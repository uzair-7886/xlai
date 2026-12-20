export const metadata = { title: 'Refund policy' };

export default function Refund() {
  return (
    <div className="wrap stack" style={{ paddingTop: '2rem', paddingBottom: '4rem', maxWidth: '44rem' }}>
      <p className="notice warn">DRAFT. Check this against Paddle&apos;s buyer terms before launch.</p>
      <h1>Refund policy</h1>
      <p>If xlai is not right for you, ask for a refund within 14 days of your first payment and you will get your money back, no questions asked.</p>
      <p>Refunds are handled by Paddle, our merchant of record. Write to [support email] with the email address you used and we will start it for you.</p>
      <p>The done-for-you setup is refundable if we could not make your calculator work.</p>
    </div>
  );
}
