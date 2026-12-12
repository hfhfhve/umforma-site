// Public examples and score formatting only. No scored question bank.
const percent=(n,total)=>total?Math.round(100*n/total):0
export const skillExamples = {
  logic: {
    prompt: "Утренний рейс раньше дневного. Ночной рейс позже дневного. Какой рейс посередине?",
    answer: "Дневной",
    explanation: "Расположите рейсы по времени: утренний, дневной, ночной. Вторым идёт дневной.",
  },
  memory: {
    stimulus: "чайник · окно · сад",
    prompt: "Какое слово шло сразу после слова «чайник»?",
    answer: "окно",
    explanation: "Представьте чайник на окне с видом на сад. Один образ помогает удержать порядок трёх слов.",
  },
  attention: {
    prompt: "Сколько точных совпадений с «Р5» в ряду: Р5 · Р6 · 5Р · Р5?",
    answer: "2",
    explanation: "Сравниваем и символы, и порядок. Совпадают первая и четвёртая пары, а в третьей символы переставлены.",
  },
  speed: {
    prompt: "Какая запись читается одинаково в обе стороны: 455 или 454?",
    answer: "454",
    explanation: "Сравните крайние цифры. У 454 это две четвёрки. В зачёт идёт точность, а не время.",
  },
  arithmetic: {
    prompt: "Билет стоит 80 ₽. Скидка — 10%. Сколько нужно заплатить?",
    answer: "72 ₽",
    explanation: "Десятая часть от 80 — это 8. Вычитаем скидку: 80 − 8 = 72.",
  },
};

// Editorial time budget in seconds, not measured population data or a time limit.
const readingSeconds = {
  logic:[20,27,34], memory:[10,12,16], attention:[11,17,23],
  speed:[8,12,16], arithmetic:[16,21,28],
};
function duration(q) {
  const reading = readingSeconds[q.domain]?.[q.difficulty-1] ?? 18;
  return reading + Math.ceil((q.stimulusMs || 0)/1000);
}
export function estimateSeconds(items) {
  return items.reduce((sum,q) => sum + duration(q), 0);
}

// A presentation allowlist, not a substitute for server-side access control.
export function publicReport(score) {
  const {total, correct} = score;
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(correct)
    || correct < 0 || correct > total) throw new RangeError("Некорректный результат");
  return {total, correct, percent: percent(correct,total)};
}
