// Pasa a claro los módulos que la web pinta en azul oscuro. Los colores van escritos dentro del código (estilos en línea),
// así que se cambian aquí, al preparar la app, mirando para qué se usa cada uno: fondo, letra o borde.
const FONDO = { '0f172a': '#f0f3ec', '1e293b': '#ffffff', '334155': '#e3e9de', '475569': '#d9e0d3', '16213a': '#f6f8f3', '111c33': '#f6f8f3', '263449': '#e9eee5', '2a3a55': '#e3e9de', '0b1220': '#f0f3ec',
  '052e16': '#e3f3e6', '064e3b': '#e3f3e6', '14532d': '#e3f3e6', '0f2a1f': '#e3f3e6', '450a0a': '#fde8e6', '7f1d1d': '#fde8e6', '451a03': '#fdf0d8', '422006': '#fdf0d8', '78350f': '#fdf0d8',
  '1e3a5f': '#e2ecf8', '172554': '#e2ecf8', '1e3a8a': '#e2ecf8', '0c1f33': '#e2ecf8', '0b2a3a': '#e2ecf8', '3b0764': '#efe7fb', '2e1065': '#efe7fb', '221a3a': '#f5f0fd', '0f3d3e': '#e1f1e6', '0d3d3e': '#e1f1e6',
  '14b8a6': '#17693a', '0d9488': '#14572f', '2dd4bf': '#17693a', '4ade80': '#22a052', '22c55e': '#22a052', 'f8fafc': '#f0f3ec' };
const LETRA = { 'e2e8f0': '#17251b', 'f1f5f9': '#17251b', 'f8fafc': '#17251b', 'cbd5e1': '#17251b', '94a3b8': '#5c6b60', '9ca3af': '#5c6b60', '64748b': '#5c6b60', '6b7280': '#5c6b60', '475569': '#6b796f', '334155': '#8d998f',
  '22c55e': '#15803d', '4ade80': '#15803d', '86efac': '#15803d', '34d399': '#15803d', '10b981': '#15803d', '14b8a6': '#17693a', '5eead4': '#17693a', '2dd4bf': '#17693a', '0d9488': '#17693a',
  'ef4444': '#b91c1c', 'f87171': '#b91c1c', 'fca5a5': '#b91c1c', 'fecaca': '#b91c1c', 'f59e0b': '#a15c07', 'fbbf24': '#a15c07', 'fcd34d': '#a15c07', 'fde68a': '#a15c07', 'facc15': '#a15c07', 'eab308': '#a15c07', 'f5c451': '#a15c07', 'fdba74': '#b4500b', 'f97316': '#c2410c', 'fb923c': '#c2410c', 'd97706': '#a15c07',
  '60a5fa': '#1d4ed8', '93c5fd': '#1d4ed8', '3b82f6': '#1d4ed8', '38bdf8': '#0369a1', 'e0f2fe': '#0369a1', '06b6d4': '#0e7490', '0ea5e9': '#0369a1', 'a78bfa': '#6d28d9', 'c4b5fd': '#6d28d9', 'c084fc': '#7e22ce', 'd8b4fe': '#7e22ce', 'a855f7': '#7e22ce', '8b5cf6': '#6d28d9' };
const BORDE = { '334155': '#d9e0d3', '1e293b': '#e3e9de', '475569': '#c3cdbd', '1e3a5f': '#d9e0d3', '263449': '#e3e9de', '2a3a55': '#d9e0d3', '0f172a': '#d9e0d3', '64748b': '#c3cdbd', '14b8a6': '#17693a', 'fbbf24': '#e0a526', '166534': '#22a052' };
// Sin saber para qué es (colores de las gráficas): solo los grises
const SUELTO = { '1e293b': '#e3e9de', '334155': '#d9e0d3', '0f172a': '#ffffff', '94a3b8': '#5c6b60', '64748b': '#5c6b60', '9ca3af': '#5c6b60', 'e2e8f0': '#17251b', 'cbd5e1': '#17251b', '4ade80': '#17803f', '22c55e': '#22a052', '86efac': '#17803f', 'f87171': '#c0392b', 'fca5a5': '#c0392b', 'fbbf24': '#c98a0a', 'fcd34d': '#c98a0a' };
export function aclarar(t) {
  return t.replace(/#([0-9a-f]{6})\b/gi, (todo, h, i) => {
    h = h.toLowerCase();
    const antes = t.slice(Math.max(0, i - 90), i), usos = [...antes.matchAll(/(background(?:-color|Color)?|border(?:-?\w+)*|outline|color|solid|dashed|dotted)\s*['"]?\s*[:= ]/gi)], u = usos.length ? usos[usos.length - 1] : null;
    // Tiene que seguir siendo la misma regla: si entre medias se cierra una declaración, ya no manda
    const corte = u && /;(?!\s*$)|["'`]>|\}/.test(antes.slice(u.index + u[0].length).replace(/['"]\s*\?|:\s*['"]/g, ''));
    const uso = !u || corte ? '' : u[1].toLowerCase();
    if (/^background/.test(uso)) return FONDO[h] || todo;
    if (/^(border|outline|solid|dashed|dotted)/.test(uso)) return BORDE[h] || todo;
    if (uso === 'color') {   // letra oscura sobre un botón de color: blanca, salvo sobre amarillo
      if (h === '0f172a' || h === '1e293b') return /background(-color)?:#(14b8a6|0d9488|2dd4bf)[^"]*$|^[^"]*background(-color)?:#(14b8a6|0d9488|2dd4bf)/i.test(t.slice(Math.max(0, i - 120), i)) ? '#ffffff' : todo;
      return LETRA[h] || todo;
    }
    return SUELTO[h] || todo;
  });
}
