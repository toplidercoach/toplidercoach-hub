<?php
/**
 * Plugin Name: TopLider Baja desde Tu cuenta
 * Description: Deja que los suscriptores de siempre (Restrict Content Pro) vean y cancelen su suscripción en club.toplidercoach.com/registro/?cuenta. Usa la misma cancelación que «Tu membresía».
 * Version: 1.0.0
 * Requires PHP: 7.4
 *
 * POST /wp-json/tlc-baja/v1/cuenta    { carnet }      -> sus suscripciones
 * POST /wp-json/tlc-baja/v1/cancelar  { carnet, id }  -> cancela una suya y devuelve lo mismo que «cuenta»
 *
 * «carnet» es el que entrega /toplider/v1/auth al entrar con usuario y contraseña. Aquí no se lee: se le pregunta a la base
 * de datos del planificador de quién es, y ella comprueba la firma y la caducidad. No guarda claves ni crea tablas.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

const TLC_BAJA_BASE  = 'https://cqteodxyvavyroxeshoz.supabase.co';
const TLC_BAJA_CLAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxdGVvZHh5dmF2eXJveGVzaG96Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNzc2OTksImV4cCI6MjA4MDg1MzY5OX0.8sJC6twae2pnrf8NDVlOV2KnSOhBC1RrqWC0IiuE614'; // clave pública, la misma de la web

add_action( 'rest_api_init', function () {
	foreach ( array( 'cuenta' => 'tlc_baja_cuenta', 'cancelar' => 'tlc_baja_cancelar' ) as $ruta => $funcion ) {
		register_rest_route( 'tlc-baja/v1', '/' . $ruta, array( 'methods' => 'POST', 'callback' => $funcion, 'permission_callback' => '__return_true' ) );
	}
} );

function tlc_baja_respuesta( $datos, $estado = 200 ) {
	$r = new WP_REST_Response( $datos, $estado );
	$r->header( 'Cache-Control', 'no-store' );
	return $r;
}

/** Número de usuario de WordPress del carnet; 0 si no vale; null si no se ha podido preguntar. */
function tlc_baja_quien( $carnet ) {
	if ( ! is_string( $carnet ) || strlen( $carnet ) > 4000 || ! preg_match( '/^[\w-]+\.[\w-]+\.[\w-]+$/D', $carnet ) ) { return 0; }
	$r = wp_remote_post( TLC_BAJA_BASE . '/rest/v1/rpc/ia_quien', array(
		'timeout' => 12,
		'headers' => array( 'apikey' => TLC_BAJA_CLAVE, 'Authorization' => 'Bearer ' . $carnet, 'Content-Type' => 'application/json' ),
		'body'    => '{}',
	) );
	if ( is_wp_error( $r ) ) { return null; }
	$estado = (int) wp_remote_retrieve_response_code( $r );
	if ( 401 === $estado || 403 === $estado ) { return 0; }
	if ( 200 !== $estado ) { return null; }
	$quien = json_decode( wp_remote_retrieve_body( $r ), true );
	return is_string( $quien ) && preg_match( '/^wp_([1-9]\d{0,9})$/D', $quien, $m ) ? (int) $m[1] : 0;
}

/** Las suscripciones que siguen dando acceso a ese usuario. */
function tlc_baja_suyas( $usuario ) {
	$cliente = rcp_get_customer_by_user_id( $usuario );
	if ( ! $cliente ) { return array(); }
	return array_values( array_filter( $cliente->get_memberships(), function ( $s ) { return ! $s->is_disabled() && $s->is_active(); } ) );
}

function tlc_baja_datos( $usuario ) {
	$u = get_userdata( $usuario );
	$l = array();
	foreach ( tlc_baja_suyas( $usuario ) as $s ) {
		$fin     = (string) $s->get_expiration_date( false );
		$sub     = (string) $s->get_gateway_subscription_id();
		$renueva = 'active' === $s->get_status() && $s->is_recurring() && '' !== $sub;
		$l[]     = array(
			'id'      => (int) $s->get_id(),
			'plan'    => (string) $s->get_membership_level_name(),
			'precio'  => (float) $s->get_recurring_amount(),
			'via'     => 0 === strpos( $sub, 'sub_' ) ? 'tarjeta' : ( 0 === strpos( $sub, 'I-' ) ? 'paypal' : 'otra' ),
			'renueva' => $renueva,
			'puede'   => $renueva && $s->can_cancel(),
			'hasta'   => preg_match( '/^[1-9]\d{3}-\d\d-\d\d/', $fin ) ? substr( $fin, 0, 10 ) : null,
		);
	}
	return array( 'nombre' => $u ? $u->display_name : '', 'correo' => $u ? $u->user_email : '', 'suscripciones' => $l );
}

/** Devuelve el usuario, o la respuesta de error que hay que dar. */
function tlc_baja_entrar( $peticion ) {
	if ( ! function_exists( 'rcp_get_customer_by_user_id' ) ) { return tlc_baja_respuesta( array( 'error' => 'interno' ), 503 ); }
	$usuario = tlc_baja_quien( $peticion->get_param( 'carnet' ) );
	if ( null === $usuario ) { return tlc_baja_respuesta( array( 'error' => 'interno' ), 503 ); }
	return $usuario ? $usuario : tlc_baja_respuesta( array( 'error' => 'sesion' ), 401 );
}

function tlc_baja_cuenta( $peticion ) {
	$usuario = tlc_baja_entrar( $peticion );
	return is_int( $usuario ) ? tlc_baja_respuesta( tlc_baja_datos( $usuario ) ) : $usuario;
}

function tlc_baja_cancelar( $peticion ) {
	$usuario = tlc_baja_entrar( $peticion );
	if ( ! is_int( $usuario ) ) { return $usuario; }
	$id = $peticion->get_param( 'id' );
	foreach ( tlc_baja_suyas( $usuario ) as $s ) {
		if ( ! is_int( $id ) || (int) $s->get_id() !== $id ) { continue; }
		if ( 'cancelled' === $s->get_status() ) { return tlc_baja_respuesta( tlc_baja_datos( $usuario ) ); } // ya estaba: pulsó dos veces
		// Lo mismo que hace el botón de «Tu membresía»: para el cobro en Stripe o PayPal y conserva el acceso hasta la fecha pagada
		$hecho = $s->cancel_payment_profile();
		if ( true !== $hecho ) {
			error_log( '[tlc-baja] suscripción ' . $id . ': ' . ( is_wp_error( $hecho ) ? $hecho->get_error_message() : 'sin respuesta' ) );
			return tlc_baja_respuesta( array( 'error' => 'no_cancelada' ), 502 );
		}
		$s->add_note( 'Cancelada por el cliente desde «Tu cuenta» (usuario ' . $usuario . ').' );
		do_action( 'rcp_process_member_cancellation', $usuario );
		return tlc_baja_respuesta( tlc_baja_datos( $usuario ) );
	}
	return tlc_baja_respuesta( array( 'error' => 'no_es_suya' ), 404 );
}
