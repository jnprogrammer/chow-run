// Liveness: the process is up. Used by Docker, load balancers and Kubernetes.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ ok: true });
}
