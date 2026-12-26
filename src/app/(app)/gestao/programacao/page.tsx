import { redirect } from "next/navigation";

// The list of programs became Celebrações; old links still arrive here.
export default function ProgramListPage() {
  redirect("/gestao/celebracoes");
}
