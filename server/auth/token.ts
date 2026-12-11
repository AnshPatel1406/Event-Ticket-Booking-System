import { SignJWT } from "jose";

export function issueAccessToken(userId: string) {
  const secret = new TextEncoder().encode(process.env.JWT_SECRET);
  if (secret.byteLength < 32) throw new Error("JWT_SECRET must contain at least 32 bytes.");

  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(secret);
}
