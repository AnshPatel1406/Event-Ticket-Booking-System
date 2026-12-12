// Creates signed login tokens (JWTs) and checks their signature and expiry.
// The login route issues them; protected routes verify them before trusting the account ID.
import { jwtVerify, SignJWT } from "jose";

// HS256 uses the same secret for signing and verification; require at least 32 bytes.
export function signingKey() {
  const secret = new TextEncoder().encode(process.env.JWT_SECRET);
  if (secret.byteLength < 32) throw new Error("JWT_SECRET must contain at least 32 bytes.");
  return secret;
}

// Include the account ID, issue time and one-hour expiry; roles stay in the database.
export function issueAccessToken(userId: string) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(signingKey());
}

// Pin HS256 so the token cannot choose its own verification method.
export function verifyAccessToken(token: string) {
  return jwtVerify(token, signingKey(), { algorithms: ["HS256"], requiredClaims: ["sub", "exp"] });
}
