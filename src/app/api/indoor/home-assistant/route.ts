import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const entityIdSchema = z
  .string()
  .trim()
  .max(180)
  .regex(/^(sensor|binary_sensor|switch|fan|climate)\.[a-z0-9_]+$/i);

const requestSchema = z.object({
  baseUrl: z.string().trim().url().max(320),
  token: z.string().trim().min(12).max(2048),
  entities: z.object({
    pm25: entityIdSchema,
    pm10: entityIdSchema.optional().or(z.literal("")),
    co2: entityIdSchema.optional().or(z.literal("")),
    voc: entityIdSchema.optional().or(z.literal("")),
    humidity: entityIdSchema.optional().or(z.literal("")),
    purifier: entityIdSchema.optional().or(z.literal("")),
  }),
});

type HomeAssistantState = {
  entity_id?: string;
  state?: string;
  last_changed?: string;
  last_updated?: string;
  attributes?: {
    friendly_name?: string;
    unit_of_measurement?: string;
    device_class?: string;
    icon?: string;
  };
};

function response(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

function isPrivateIpv4(host: string) {
  if (isIP(host) !== 4) return false;
  const octets = host.split(".").map(Number);
  return (
    octets[0] === 10 ||
    octets[0] === 127 ||
    (octets[0] === 192 && octets[1] === 168) ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
  );
}

function isAllowedHomeAssistantUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (url.username || url.password || url.search || url.hash || !["http:", "https:"].includes(url.protocol)) {
      return false;
    }
    if (url.pathname !== "/" && url.pathname !== "") return false;

    const localName =
      host === "localhost" ||
      host === "homeassistant" ||
      host.endsWith(".local") ||
      host.endsWith(".home.arpa");
    const localIpv6 = host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:");
    const nabuCasa = host.endsWith(".ui.nabu.casa");
    if (nabuCasa) return url.protocol === "https:";
    if (!(localName || localIpv6 || isPrivateIpv4(host))) return false;
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const requestHost = request.headers.get("host");
  if (!origin || !requestHost) return response({ error: "A same-origin browser request is required." }, 403);
  try {
    if (new URL(origin).host !== requestHost) return response({ error: "Cross-site requests are not allowed." }, 403);
  } catch {
    return response({ error: "Invalid request origin." }, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return response({ error: "Invalid JSON request body." }, 400);
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return response({ error: "Add a valid Home Assistant address, access token, and PM2.5 sensor entity." }, 400);
  }
  if (!isAllowedHomeAssistantUrl(parsed.data.baseUrl)) {
    return response({ error: "Use a local Home Assistant address or a secure Home Assistant Cloud URL." }, 400);
  }

  const base = new URL(parsed.data.baseUrl);
  const headers = {
    Authorization: `Bearer ${parsed.data.token}`,
    Accept: "application/json",
  };

  try {
    const authCheck = await fetch(new URL("/api/", base), {
      headers,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    });
    if (!authCheck.ok) {
      return response(
        { error: authCheck.status === 401 ? "Home Assistant rejected the token. Check it and try again." : `Home Assistant returned ${authCheck.status}.` },
        authCheck.status === 401 ? 401 : 502
      );
    }

    const readings: Record<string, unknown> = {};
    const entries = Object.entries(parsed.data.entities).filter(([, entityId]) => Boolean(entityId));
    await Promise.all(
      entries.map(async ([key, entityId]) => {
        if (!entityId) return;
        try {
          const stateResponse = await fetch(
            new URL(`/api/states/${encodeURIComponent(entityId)}`, base),
            {
              headers,
              cache: "no-store",
              redirect: "error",
              signal: AbortSignal.timeout(6000),
            }
          );
          if (!stateResponse.ok) {
            readings[key] = { entityId, error: stateResponse.status === 404 ? "Entity not found" : `Home Assistant returned ${stateResponse.status}` };
            return;
          }
          const state = (await stateResponse.json()) as HomeAssistantState;
          readings[key] = {
            entityId: state.entity_id ?? entityId,
            state: state.state ?? "unknown",
            unit: state.attributes?.unit_of_measurement ?? "",
            label: state.attributes?.friendly_name ?? entityId,
            deviceClass: state.attributes?.device_class ?? "",
            lastUpdated: state.last_updated ?? state.last_changed ?? null,
          };
        } catch {
          readings[key] = { entityId, error: "Could not read this entity" };
        }
      })
    );

    const primary = readings.pm25 as { error?: string } | undefined;
    if (primary?.error) return response({ error: `PM2.5 sensor: ${primary.error}. Check the entity ID in Home Assistant.` }, 422);

    return response({
      source: "Home Assistant",
      checkedAt: new Date().toISOString(),
      readings,
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return response(
      { error: timedOut ? "Home Assistant took too long to respond. Check that its address is reachable from this app." : "Could not connect to Home Assistant. Check its address and network access." },
      502
    );
  }
}
