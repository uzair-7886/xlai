export const metadata = { title: 'Terms of service' };

export default function Terms() {
  return (
    <div className="wrap stack" style={{ paddingTop: '2rem', paddingBottom: '4rem', maxWidth: '44rem' }}>
      <p className="notice warn">DRAFT. Have a lawyer review this before launch. Replace the bracketed parts.</p>
      <h1>Terms of service</h1>
      <p>These terms apply to your use of xlai, operated by [legal name and address].</p>
      <h2>What xlai does</h2>
      <p>You upload an Excel file. We turn it into a web calculator that you can share. Calculations run on our servers.</p>
      <h2>Your files and your responsibility</h2>
      <p>You are responsible for the content and correctness of your spreadsheet and for the way you use the results. The “Match Check” compares our results with the values saved in your file. It helps you spot differences, but it does not guarantee that your calculator is correct or suitable for any purpose, including financial, insurance, tax, medical or engineering decisions.</p>
      <h2>Payments</h2>
      <p>Our order process is handled by our online reseller and merchant of record, Paddle.com. Paddle handles payment, taxes and refunds. Plans renew until cancelled. You can cancel at any time from your Billing page; the plan stays active until the end of the paid period.</p>
      <h2>Refunds</h2>
      <p>See our <a href="/refund">refund policy</a>.</p>
      <h2>Acceptable use</h2>
      <p>Do not upload unlawful content, malware, or files you have no right to use. We may suspend calculators that break these terms or put the service at risk.</p>
      <h2>Availability and liability</h2>
      <p>We work hard to keep xlai running but do not promise uninterrupted service. To the extent the law allows, our liability is limited to the amount you paid in the 12 months before the claim. [Lawyer: confirm.]</p>
      <h2>Contact</h2>
      <p>[support email]</p>
    </div>
  );
}
