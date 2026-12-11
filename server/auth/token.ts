import { jwtVerify, SignJWT } from "jose";

export function signingKey() {
  const secret = new TextEncoder().encode(process.env.JWT_SECRET);
  if (secret.byteLength < 32) throw new Error("JWT_SECRET must contain at least 32 bytes.");
  return secret;
}

export function issueAccessToken(userId: string) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(signingKey());
}

export function verifyAccessToken(token: string) {
  return jwtVerify(token, signingKey(), { algorithms: ["HS256"], requiredClaims: ["sub", "exp"] });
}
