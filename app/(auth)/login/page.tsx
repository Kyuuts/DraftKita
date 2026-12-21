import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk · DraftKita" };

export default function LoginPage() {
  return <LoginForm />;
}
