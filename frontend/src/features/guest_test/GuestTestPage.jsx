// Test năng lực miễn phí cho khách vãng lai (UC02).
import BackBar, { Crumb } from "../../components/BackButton";
import AdaptiveTest from "./AdaptiveTest";

export default function GuestTestPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-8">
      <BackBar className="mb-5">
        <Crumb last>Test năng lực</Crumb>
      </BackBar>
      <h1 className="text-3xl font-extrabold tracking-tight">Test năng lực miễn phí</h1>
      <p className="mb-6 mt-1 text-muted">Biết mình nên lên tàu ở ga nào trước khi đăng ký.</p>
      <AdaptiveTest kind="guest" />
    </section>
  );
}
