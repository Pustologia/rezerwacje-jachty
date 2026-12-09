// Dane firmy używane w mailach i umowie. [PLACEHOLDER] – do uzupełnienia przez Macieja.
export const COMPANY = {
  name: process.env.COMPANY_NAME ?? "Czartery Szatanek",
  legal: process.env.COMPANY_LEGAL ?? "[NAZWA FIRMY, ADRES, NIP]",
  port: "Port Bocianie Gniazdo, Ryn",
  phone: process.env.COMPANY_PHONE ?? "[TELEFON]",
  email: process.env.COMPANY_EMAIL ?? "[E-MAIL]",
  bankAccount: process.env.COMPANY_BANK ?? "[NUMER KONTA]",
  website: "https://szatanek.pl",
  pickupHours: "17:00–21:00",
  returnHours: "08:00–11:00",
};

export const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
