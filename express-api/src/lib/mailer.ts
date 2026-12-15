import nodemailer from "nodemailer";
import { config } from "../config.js";

export const mailer = nodemailer.createTransport(config.SMTP_URL);

export function sendMail(to: string, subject: string, text: string) {
  return mailer.sendMail({ from: config.MAIL_FROM, to, subject, text });
}
