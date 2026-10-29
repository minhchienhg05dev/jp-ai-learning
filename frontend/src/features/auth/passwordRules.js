// BR01: tối thiểu 8 ký tự, có chữ hoa, chữ thường, chữ số, không trùng email (backend kiểm tra lại).
export function passwordChecks(password, email = "") {
  const local = email.split("@")[0].toLowerCase();
  return [
    { label: "Ít nhất 8 ký tự", ok: password.length >= 8 },
    { label: "Có chữ hoa", ok: /[A-Z]/.test(password) },
    { label: "Có chữ thường", ok: /[a-z]/.test(password) },
    { label: "Có chữ số", ok: /\d/.test(password) },
    {
      label: "Không trùng email",
      ok: password.length > 0 && ![email.toLowerCase(), local].includes(password.toLowerCase()),
    },
  ];
}
