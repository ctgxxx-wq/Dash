// Deterministic + Randomized Mental Math Quiz Generator for Stamina Refills

export interface MathQuizQuestion {
  id: string;
  prompt: string;
  options: number[];
  correctAnswer: number;
  hint: string;
  hintDe: string;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildPlausibleOptions(correct: number): number[] {
  const set = new Set<number>([correct]);
  const deltas = [-12, -10, -4, -3, -2, -1, 1, 2, 3, 4, 10, 12];
  let safety = 0;
  while (set.size < 4 && safety < 40) {
    safety++;
    const delta = deltas[Math.floor(Math.random() * deltas.length)];
    const candidate = correct + delta;
    if (candidate >= 0 && candidate !== correct) {
      set.add(candidate);
    }
  }
  let fallback = 1;
  while (set.size < 4) {
    if (!set.has(correct + fallback)) set.add(correct + fallback);
    fallback++;
  }
  return shuffleArray([...set]);
}

export function generateMathQuizQuestion(level = 1): MathQuizQuestion {
  const lvl = Math.max(1, Math.min(7, Math.trunc(level || 1)));
  const roll = Math.random();
  let prompt = "";
  let correctAnswer = 0;
  let hint = "";
  let hintDe = "";

  if (lvl <= 2) {
    if (roll < 0.35) {
      const a = randInt(12, 48);
      const b = randInt(9, 36);
      correctAnswer = a + b;
      prompt = `${a} + ${b} = ?`;
      hint = "Add the tens first, then the ones.";
      hintDe = "Addiere zuerst die Zehner, dann die Einer.";
    } else if (roll < 0.68) {
      const a = randInt(28, 75);
      const b = randInt(9, Math.min(34, a - 4));
      correctAnswer = a - b;
      prompt = `${a} − ${b} = ?`;
      hint = "Count backward by tens, then ones.";
      hintDe = "Zähle zuerst die Zehner zurück, dann die Einer.";
    } else {
      const a = randInt(3, 9);
      const b = randInt(4, 9);
      correctAnswer = a * b;
      prompt = `${a} × ${b} = ?`;
      hint = "Quick times-table check!";
      hintDe = "Kleines Einmaleins!";
    }
  } else if (lvl <= 4) {
    if (roll < 0.42) {
      const a = randInt(6, 12);
      const b = randInt(4, 9);
      correctAnswer = a * b;
      prompt = `${a} × ${b} = ?`;
      hint = "Break it into tens + ones if needed.";
      hintDe = "Zerlege die Zahl in Zehner und Einer.";
    } else if (roll < 0.72) {
      const b = randInt(3, 9);
      const q = randInt(4, 12);
      const a = b * q;
      correctAnswer = q;
      prompt = `${a} ÷ ${b} = ?`;
      hint = `Think: ${b} × ? = ${a}`;
      hintDe = `Überlege: ${b} × ? = ${a}`;
    } else {
      const a = randInt(36, 89);
      const b = randInt(17, 48);
      correctAnswer = a + b;
      prompt = `${a} + ${b} = ?`;
      hint = "Add tens + ones mentally.";
      hintDe = "Rechne Zehner plus Zehner und Einer plus Einer.";
    }
  } else if (lvl <= 6) {
    if (roll < 0.4) {
      const a = randInt(7, 15);
      const b = randInt(6, 9);
      correctAnswer = a * b;
      prompt = `${a} × ${b} = ?`;
      if (a > 10) {
        const tens = Math.floor(a / 10) * 10;
        const ones = a % 10;
        hint = `Try (${tens} × ${b}) + (${ones} × ${b}).`;
        hintDe = `Rechne (${tens} × ${b}) + (${ones} × ${b}).`;
      } else if (a === 10) {
        hint = `Multiply by 10: append a 0 to ${b}.`;
        hintDe = `Mal 10 rechnen: einfach eine 0 an ${b} anhängen.`;
      } else if (a === 9) {
        hint = `Try (10 × ${b}) − ${b}.`;
        hintDe = `Rechne (10 × ${b}) − ${b}.`;
      } else if (a === 8) {
        hint = `Try (10 × ${b}) − (2 × ${b}).`;
        hintDe = `Rechne (10 × ${b}) − (2 × ${b}).`;
      } else {
        const rem = a - 5;
        hint = `Try (5 × ${b}) + (${rem} × ${b}).`;
        hintDe = `Rechne (5 × ${b}) + (${rem} × ${b}).`;
      }
    } else if (roll < 0.7) {
      const b = randInt(4, 12);
      const q = randInt(6, 14);
      const a = b * q;
      correctAnswer = q;
      prompt = `${a} ÷ ${b} = ?`;
      hint = `What times ${b} equals ${a}?`;
      hintDe = `Welche Zahl mal ${b} ergibt ${a}?`;
    } else {
      const a = randInt(4, 9);
      const b = randInt(3, 8);
      const c = randInt(5, 19);
      correctAnswer = a * b + c;
      prompt = `(${a} × ${b}) + ${c} = ?`;
      hint = "Multiply first, then add!";
      hintDe = "Punkt- vor Strichrechnung: erst multiplizieren, dann addieren!";
    }
  } else {
    if (roll < 0.35) {
      const a = randInt(12, 19);
      const b = randInt(6, 9);
      const tens = Math.floor(a / 10) * 10;
      const ones = a % 10;
      correctAnswer = a * b;
      prompt = `${a} × ${b} = ?`;
      hint = `Try (${tens} × ${b}) + (${ones} × ${b}).`;
      hintDe = `Rechne (${tens} × ${b}) + (${ones} × ${b}).`;
    } else if (roll < 0.68) {
      const b = randInt(6, 12);
      const q = randInt(9, 16);
      const a = b * q;
      correctAnswer = q;
      prompt = `${a} ÷ ${b} = ?`;
      hint = `Think: ${b} × 10 = ${b * 10}, then adjust to ${a}.`;
      hintDe = `Überlege: ${b} × 10 = ${b * 10}, dann bis ${a} anpassen.`;
    } else {
      const a = randInt(6, 12);
      const b = randInt(4, 9);
      const c = randInt(7, 25);
      correctAnswer = a * b + c;
      prompt = `(${a} × ${b}) + ${c} = ?`;
      hint = "Multiply first, then add!";
      hintDe = "Punkt- vor Strichrechnung: erst multiplizieren, dann addieren!";
    }
  }

  return {
    id: `math-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    prompt,
    options: buildPlausibleOptions(correctAnswer),
    correctAnswer,
    hint,
    hintDe,
  };
}

export function checkMathQuizAnswer(question: MathQuizQuestion | null | undefined, chosen: number): boolean {
  if (!question || typeof question.correctAnswer !== "number") return false;
  return Number(chosen) === question.correctAnswer;
}

export type MathChallengeMode = "arithmetic" | "physics" | "estimate";

export interface ArithmeticMathChallenge extends MathQuizQuestion {
  mode: "arithmetic";
}

export interface PhysicsMathChallenge extends MathQuizQuestion {
  mode: "physics";
  promptDe: string;
  unit: string;
}

export interface EstimateMathChallenge {
  id: string;
  mode: "estimate";
  min: number;
  max: number;
  target: number;
  tolerance: number;
  promptDe: string;
  hintDe: string;
}

export type MathChallenge =
  | ArithmeticMathChallenge
  | PhysicsMathChallenge
  | EstimateMathChallenge;

function makeChallengeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function generateMathChallenge(
  level = 1,
  mode: MathChallengeMode = "arithmetic",
): MathChallenge {
  const lvl = Math.max(1, Math.min(7, Math.trunc(Number.isFinite(level) ? level : 1)));

  if (mode === "physics") {
    const roll = Math.random();
    let prompt = "";
    let promptDe = "";
    let correctAnswer = 0;
    let hint = "";
    let hintDe = "";
    let unit = "m";

    if (roll < 0.34) {
      const speed = randInt(lvl <= 2 ? 4 : 5, lvl <= 2 ? 8 : 12);
      const seconds = randInt(lvl <= 3 ? 3 : 4, lvl <= 4 ? 7 : 10);
      correctAnswer = speed * seconds;
      unit = "m";
      prompt = `You sprint at ${speed} m/s for ${seconds} s. How many meters do you cover?`;
      promptDe = `Du sprintest ${seconds} s lang mit ${speed} m/s. Wie viele Meter schaffst du?`;
      hint = `Distance = speed × time (${speed} × ${seconds}).`;
      hintDe = `Strecke = Tempo × Zeit (${speed} × ${seconds}).`;
    } else if (roll < 0.67) {
      const pads = randInt(2, lvl <= 2 ? 4 : 6);
      const jumpDist = randInt(lvl <= 2 ? 5 : 6, lvl <= 4 ? 10 : 14);
      const bonus = lvl >= 4 ? randInt(2, 8) : 0;
      correctAnswer = pads * jumpDist + bonus;
      unit = "m";
      if (bonus > 0) {
        prompt = `${pads} jump pads each launch you ${jumpDist} m, plus a ${bonus} m slide. Total distance?`;
        promptDe = `${pads} Sprungfelder werfen dich je ${jumpDist} m weit, plus ${bonus} m Rutschen. Gesamtstrecke?`;
        hint = `Multiply (${pads} × ${jumpDist}), then add ${bonus}.`;
        hintDe = `Erst multiplizieren (${pads} × ${jumpDist}), dann ${bonus} addieren.`;
      } else {
        prompt = `${pads} jump pads each launch you ${jumpDist} m forward. Total distance?`;
        promptDe = `${pads} Sprungfelder werfen dich jeweils ${jumpDist} m weit. Gesamtstrecke?`;
        hint = `Multiply pads × distance (${pads} × ${jumpDist}).`;
        hintDe = `Anzahl × Weite rechnen (${pads} × ${jumpDist}).`;
      }
    } else {
      const segments = randInt(lvl <= 2 ? 3 : 4, lvl <= 4 ? 6 : 9);
      const gap = randInt(lvl <= 2 ? 8 : 12, lvl <= 4 ? 18 : 25);
      correctAnswer = segments * gap;
      unit = "m";
      prompt = `A course has ${segments} equal sections of ${gap} m between checkpoints. How long is it?`;
      promptDe = `Ein Parcours hat ${segments} gleich lange Abschnitte à ${gap} m zwischen Checkpoints. Wie lang ist er?`;
      hint = `Total = sections × spacing (${segments} × ${gap}).`;
      hintDe = `Gesamtlänge = Abschnitte × Abstand (${segments} × ${gap}).`;
    }

    return {
      id: makeChallengeId("phys"),
      mode: "physics",
      prompt,
      promptDe,
      unit,
      options: buildPlausibleOptions(correctAnswer),
      correctAnswer,
      hint,
      hintDe,
    };
  }

  if (mode === "estimate") {
    let min = 0;
    let max = 100;
    let target = 50;
    let tolerance = 10;
    let promptDe = "";
    let hintDe = "";

    if (lvl <= 2) {
      min = 0;
      max = 100;
      const a = randInt(15, 55);
      const b = randInt(10, 35);
      target = a + b;
      tolerance = 10;
      promptDe = `Schätze auf dem Zahlenstrahl: ${a} + ${b}`;
      hintDe = "Orientiere dich an der Mitte (50) und runde zuerst auf Zehner.";
    } else if (lvl <= 4) {
      min = 0;
      max = 200;
      const a = randInt(6, 14);
      const b = randInt(7, 12);
      target = a * b;
      tolerance = 16;
      promptDe = `Wo liegt ungefähr ${a} × ${b} auf dem Zahlenstrahl?`;
      hintDe = `Vergleiche mit 10 × ${b} = ${10 * b}.`;
    } else {
      min = 0;
      max = 500;
      const a = randInt(12, 24);
      const b = randInt(11, 18);
      target = a * b;
      tolerance = 30;
      promptDe = `Schätze die Strecke: ${a} m/s × ${b} s`;
      hintDe = `Rechne grob ${Math.round(a / 5) * 5} × ${b} oder ${a} × 10 + Rest.`;
    }

    return {
      id: makeChallengeId("est"),
      mode: "estimate",
      min,
      max,
      target,
      tolerance,
      promptDe,
      hintDe,
    };
  }

  return {
    ...generateMathQuizQuestion(lvl),
    mode: "arithmetic",
  };
}

export interface NumberLineChallenge {
  id: string;
  mode: "estimate";
  promptDe: string;
  min: number;
  max: number;
  target: number;
  tolerance: number;
  hintDe: string;
}

export function generateNumberLineChallenge(level = 1): NumberLineChallenge {
  const lvl = Math.max(1, Math.min(7, Math.trunc(Number.isFinite(level) ? level : 1)));
  let min = 0;
  let max = 100;
  let target = 50;
  let tolerance = 10;
  let promptDe = "";
  let hintDe = "";

  if (lvl <= 2) {
    min = 0;
    max = 100;
    const a = randInt(15, 55);
    const b = randInt(10, 35);
    target = a + b;
    tolerance = 10;
    promptDe = `Schätze auf dem Zahlenstrahl: ${a} + ${b}`;
    hintDe = "Orientiere dich an der Mitte (50) und runde zuerst auf Zehner.";
  } else if (lvl <= 4) {
    min = 0;
    max = 200;
    const a = randInt(6, 14);
    const b = randInt(7, 12);
    target = a * b;
    tolerance = 16;
    promptDe = `Wo liegt ungefähr ${a} × ${b} auf dem Zahlenstrahl?`;
    hintDe = `Vergleiche mit 10 × ${b} = ${10 * b}.`;
  } else {
    min = 0;
    max = 500;
    const a = randInt(12, 24);
    const b = randInt(11, 18);
    target = a * b;
    tolerance = 30;
    promptDe = `Schätze die Strecke: ${a} m/s × ${b} s`;
    hintDe = `Rechne grob ${Math.round(a / 5) * 5} × ${b} oder ${a} × 10 + Rest.`;
  }

  return {
    id: makeChallengeId("nl"),
    mode: "estimate",
    promptDe,
    min,
    max,
    target,
    tolerance,
    hintDe,
  };
}

export interface FractionTileChallenge {
  id: string;
  mode: "fraction";
  promptDe: string;
  denominator: number;
  numerator: number;
  totalTiles: number;
  hintDe: string;
}

export function generateFractionTileChallenge(level = 1): FractionTileChallenge {
  const lvl = Math.max(1, Math.min(7, Math.trunc(Number.isFinite(level) ? level : 1)));
  const pool = lvl <= 2 ? [2, 4] : lvl <= 4 ? [3, 4, 5, 6] : [4, 5, 6, 8];
  const denominator = pool[randInt(0, pool.length - 1)];
  const numerator = randInt(1, Math.max(1, denominator - 1));
  const multiplier = lvl <= 2 ? 1 : randInt(1, 2);
  const totalTiles = denominator * multiplier;
  const requiredTiles = numerator * multiplier;

  return {
    id: makeChallengeId("frac"),
    mode: "fraction",
    promptDe: `Tippe genau ${numerator}/${denominator} der Kacheln an!`,
    denominator,
    numerator,
    totalTiles,
    hintDe:
      multiplier === 1
        ? `Teile die ${totalTiles} Kacheln in ${denominator} gleiche Teile und wähle ${numerator} davon.`
        : `${numerator}/${denominator} von ${totalTiles} Kacheln entspricht ${requiredTiles} Kacheln.`,
  };
}

