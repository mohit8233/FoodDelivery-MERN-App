# DPDP Act 2023 + DPDP Rules 2025 — Technical Readiness Notes

> **Disclaimer:** Ye technical taiyaari hai, legal guarantee nahi. Asli business
> chalane se pehle privacy policy aur process ek lawyer se check karana hoga.
> DPDP penalty provisions **13 May 2027** se lagu hongi (security safeguards
> fail hone par up to ₹250 crore, breach notice na dene par up to ₹200 crore
> tak ka provision hai). Abhi se taiyaari karna sahi kadam hai.

## Project me kya-kya laga hai

### Consent + Privacy Notice
- Register par saaf consent checkbox + 18+ confirmation, bina tick register nahi hota.
- Privacy Notice page: `/privacy` (kya data, kyu, kitne din, kiske saath share —
  Razorpay / Cloudinary / SMTP / hosting). Server API: `GET /api/privacy-notice`.
- Consent record database me: `user.consent = { givenAt, policyVersion, purposes, withdrawnAt }`.
  Policy badlo to `PRIVACY_POLICY_VERSION` env badal do.
- Consent wapas lena: Profile → Your Data & Privacy → Withdraw Consent
  (`POST /api/auth/consent/withdraw`) — account deactivate + logout ho jata hai.

### User rights
- **Access/download:** Profile se `GET /api/auth/export-data` (JSON download).
- **Correction:** Profile page par naam/phone/address edit.
- **Erasure:** Profile se account delete (`DELETE /api/auth/account`, password confirm).
  Personal data (profile, addresses, cart, notifications, reviews) delete hota hai;
  order/payment record legal/tax ke liye anonymised rakha jata hai (address/notes hat jate hain).
- **Grievance:** `GRIEVANCE_EMAIL` env me asli email dalo — Privacy page par dikhta hai.

### Data minimisation + logs
- Sirf zaroori fields; card data server par kabhi nahi (Razorpay hosted checkout).
- Logs me password/token nahi; email mask hota hai; production error me andar ki detail nahi.
- Audit/access logs `AuditLog` collection me: kaun, kab, kaun sa route, status —
  request body nahi, IP sirf hash. TTL 400 din (>1 saal retention, Rule 6).

### Security safeguards (Rule 6)
- Encryption in transit: production me HTTPS zaroori hai (Vercel/Render auto HTTPS dete hain).
  `NODE_ENV=production` par refresh cookie `Secure` + `SameSite=None` + CSRF double-submit.
- Access control: role-based (customer/admin/delivery), har private route par auth,
  IDOR ownership checks (dusre ka order/address/review nahi khulta).
- Password bcrypt (12 rounds) + policy (8+ chars, 1 uppercase, 1 number),
  login rate-limit + account lockout, email OTP verification.
- Input sanitization (NoSQL injection + XSS), Helmet security headers, CORS allow-list,
  upload magic-bytes check, payment signature timing-safe compare.
- Access token browser memory me, localStorage me nahi; refresh token httpOnly cookie.
- **Backup:** MongoDB Atlas ke automated backups on rakho (paid tier) ya roz
  `mongodump` ka scheduled backup lo aur restore test karo. Backup bhi encrypted
  jagah rakho, access sirf admin ko do.

### Data retention / cleanup
- `npm run cleanup` (server folder) roz cron se chalao: expired OTP/reset token saaf,
  400 din se purane audit logs delete. AuditLog par TTL index bhi laga hai.

## Personal data breach ho to kya karein (process)

1. **Turant contain karo:** affected system band/isolate karo, compromised
   keys/passwords rotate karo (JWT secrets, Razorpay, SMTP, MongoDB password),
   sab users ke refresh token invalidate karo agar zaroorat ho.
2. **Users ko bina der bataye (without delay):** har affected user ko plain
   language me notice bhejo — kya hua, kaun sa data affected hai, tumne kya
   kiya, user ko kya karna chahiye (password badlo), grievance contact.
   Admin route ready hai: `POST /api/admin/breach-notice`
   body: `{ "description": "...", "affectedData": "...", "actionTaken": "..." }`
   (SMTP configured hona chahiye; pehle apne email par test karo.)
3. **Data Protection Board ko 72 ghante ke andar detailed report** bhejo, jisme ho:
   breach ki nature/extent/timing, kaun sa personal data, kitne users affected,
   likely consequences, tumne kya mitigation liya, aur aage ke steps.
   (Board ka official portal/process us samay ke rules ke hisab se check karo.)
4. **Record rakho:** kab pata chala, kya-kya kiya, kisko kab notice bheja —
   audit logs isme madad karenge.
5. Root cause fix karke hi system wapas live karo; lawyer ko turant involve karo.

## Bachcho ka data
- Service 18+ ke liye hai; register par 18+ confirmation checkbox hai aur
  Privacy Notice me saaf likha hai. Bachcho ka data jaan-bujh kar collect nahi karte,
  targeted ads/tracking nahi hai.

## API notes
- Base path `/api` hai. Bade breaking change par `/api/v2` banana aur purana
  version kuch samay chalana (versioning) — abhi v1 hi hai, note ke roop me rakha hai.
- Har private route auth-protected hai; public routes sirf catalog/privacy/health/auth-entry hain.
- Mass-assignment protection: address/profile/admin update me sirf allowed fields jate hain.
