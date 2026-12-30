/**
 * Días hábiles de Colombia: lunes a viernes sin festivos. Los festivos se
 * calculan (ley Emiliani y Pascua), así no hay una lista que se quede vieja.
 * Los días van como «2026-12-28»; Colombia es UTC-5 todo el año.
 */
const DIA_MS = 86_400_000;
const COLOMBIA_MS = 5 * 3_600_000;

const FIJOS = ["01-01", "05-01", "07-20", "08-07", "12-08", "12-25"];
/** Se celebran el lunes siguiente si no caen en lunes. */
const AL_LUNES = ["01-06", "03-19", "06-29", "08-15", "10-12", "11-01", "11-11"];
/** Días contados desde el domingo de Pascua, ya trasladados al lunes los que toca. */
const DESDE_PASCUA = [-3, -2, 43, 64, 71];

const utc = (dia: string) => Date.parse(`${dia}T00:00:00Z`);
const aDia = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Domingo de Pascua (algoritmo gregoriano anónimo). */
function pascua(ano: number): number {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(ano, Math.floor(n / 31) - 1, (n % 31) + 1);
}

const porAno = new Map<number, Set<string>>();

export function festivos(ano: number): Set<string> {
  const previos = porAno.get(ano);
  if (previos) return previos;
  const lunes = (ms: number) => ms + ((8 - new Date(ms).getUTCDay()) % 7) * DIA_MS;
  const p = pascua(ano);
  const todos = new Set([
    ...FIJOS.map((d) => `${ano}-${d}`),
    ...AL_LUNES.map((d) => aDia(lunes(utc(`${ano}-${d}`)))),
    ...DESDE_PASCUA.map((n) => aDia(p + n * DIA_MS)),
  ]);
  porAno.set(ano, todos);
  return todos;
}

export function esHabil(dia: string): boolean {
  const semana = new Date(utc(dia)).getUTCDay();
  return semana !== 0 && semana !== 6 && !festivos(Number(dia.slice(0, 4))).has(dia);
}

/** El reloj corre las 24 horas de cada día hábil y se detiene en los demás: viernes 10:00 + 24 h = lunes 10:00. */
export function masHorasHabiles(inicio: Date, horas: number): Date {
  let local = inicio.getTime() - COLOMBIA_MS;
  let faltan = horas * 3_600_000;
  for (;;) {
    const fin = (Math.floor(local / DIA_MS) + 1) * DIA_MS;
    if (esHabil(aDia(local))) {
      if (local + faltan < fin) return new Date(local + faltan + COLOMBIA_MS);
      faltan -= fin - local;
    }
    local = fin;
  }
}

/** El día hábil número `n` después de `dia` (sin contarlo). */
export function masDiasHabiles(dia: string, n: number): string {
  let ms = utc(dia);
  for (let quedan = n; quedan > 0; ) {
    ms += DIA_MS;
    if (esHabil(aDia(ms))) quedan--;
  }
  return aDia(ms);
}
