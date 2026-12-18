const otpTemplate = (otp, expiryMinutes = 2, purpose = 'verification') => {
  const isReset = purpose === 'reset';
  const heading = isReset ? 'Password Reset' : 'Verify Your Email';
  const lead = isReset
    ? 'Use the code below to reset your Coursify password:'
    : 'Use the code below to finish creating your Coursify account:';
  const year = new Date().getFullYear();

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <title>${heading}</title>
  </head>
  <body style="margin:0;padding:24px;background:#f4f5f7;font-family:Inter,Arial,sans-serif;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e5e7eb;">
      <h1 style="margin:0 0 12px;font-size:22px;color:#111827;text-align:center;">${heading}</h1>
      <p style="margin:0 0 24px;font-size:14px;color:#4b5563;text-align:center;line-height:1.6;">${lead}</p>
      <div style="text-align:center;margin:0 0 24px;">
        <span style="display:inline-block;font-size:28px;font-weight:700;letter-spacing:6px;color:#4338ca;background:#eef2ff;padding:12px 24px;border-radius:10px;">
          ${otp}
        </span>
      </div>
      <p style="margin:0;font-size:13px;color:#6b7280;text-align:center;">
        This code expires in ${expiryMinutes} minutes. If you didn't request this, you can safely ignore this email.
      </p>
      <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #f3f4f6;font-size:12px;color:#9ca3af;text-align:center;">
        &copy; ${year} Coursify
      </p>
    </div>
  </body>
  </html>
  `;
};

module.exports = otpTemplate;
