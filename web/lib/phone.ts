/**
 * lib/phone.ts
 *
 * Маска для телефонов РФ: +7 (XXX) XXX-XX-XX.
 * formatPhone — для отображения, normalizePhone — для отправки на бэк.
 */

const MAX_DIGITS = 11; // 7 + 10

/**
 * Из произвольной строки берёт цифры, нормализует первую к 7
 * и форматирует в "+7 (XXX) XXX-XX-XX". Пишет частично — для onChange.
 */
export function formatPhone(input: string): string {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("8")) digits = "7" + digits.slice(1);
  if (digits && !digits.startsWith("7")) digits = "7" + digits;
  digits = digits.slice(0, MAX_DIGITS);

  if (digits.length === 0) return "";

  const a = digits.slice(1, 4);   // XXX
  const b = digits.slice(4, 7);   // XXX
  const c = digits.slice(7, 9);   // XX
  const d = digits.slice(9, 11);  // XX

  let out = "+7";
  if (a) out += ` (${a}`;
  if (a.length === 3) out += ")";
  if (b) out += ` ${b}`;
  if (c) out += `-${c}`;
  if (d) out += `-${d}`;
  return out;
}

/**
 * Нормализует ввод к E.164-подобному виду "+7XXXXXXXXXX" для бэка.
 * Возвращает "" если цифр меньше 11.
 */
export function normalizePhone(input: string): string {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("8")) digits = "7" + digits.slice(1);
  if (digits && !digits.startsWith("7")) digits = "7" + digits;
  if (digits.length !== MAX_DIGITS) return "";
  return "+" + digits;
}

/**
 * true, если в строке ровно 11 цифр и она начинается с 7/8.
 */
export function isPhoneComplete(input: string): boolean {
  const digits = input.replace(/\D/g, "");
  return digits.length === MAX_DIGITS && (digits.startsWith("7") || digits.startsWith("8"));
}

/**
 * Обёртка для onChange: если пользователь стёр форматирующий символ (кол-во цифр
 * не изменилось, но строка стала короче) — убираем одну цифру, иначе форматируем как обычно.
 * Передавать prevValue = текущее значение в state до onChange.
 */
export function handlePhoneInput(newValue: string, prevValue: string): string {
  const prevDigits = prevValue.replace(/\D/g, "");
  const newDigits = newValue.replace(/\D/g, "");
  if (newDigits.length === prevDigits.length && newValue.length < prevValue.length) {
    return formatPhone(prevDigits.slice(0, -1));
  }
  return formatPhone(newValue);
}
