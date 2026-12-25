import OAuthProvider, { AuthorizationError } from "@cloudflare/workers-oauth-provider";
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler, getMcpAuthContext } from "agents/mcp/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";

interface Env {
  OAUTH_KV: KVNamespace;
  FIREBASE_PROJECT_ID: string;
  FIREBASE_API_KEY: string;
  OAUTH_PROVIDER: any;
}
type AuthProps = { userId: string; email?: string; refreshToken: string };
const FIREBASE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

function html(body: string, status = 200, headers?: HeadersInit) {
  const h = new Headers(headers);
  h.set("content-type", "text/html; charset=utf-8");
  h.set("cache-control", "no-store");
  h.set("content-security-policy", "default-src 'none'; script-src 'self' https://www.gstatic.com 'unsafe-inline'; connect-src https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  h.set("x-frame-options", "DENY");
  h.set("referrer-policy", "no-referrer");
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Conectar Rumbo</title><body style="font:16px system-ui;max-width:560px;margin:40px auto;padding:0 18px;color:#17283f">${body}</body></html>`, { status, headers: h });
}
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

async function limitRequestBody(request: Request, maxBytes: number): Promise<Request> {
  if (!request.body) return request;
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new Error("Solicitud demasiado grande.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Solicitud demasiado grande.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Request(request.url, { method: request.method, headers: request.headers, body: bytes, redirect: "manual" });
}

async function authorize(request: Request, env: Env) {
  const oauth = env.OAUTH_PROVIDER;
  if (request.method === "GET") {
    let authRequest: any;
    try {
      authRequest = await oauth.parseAuthRequest(request);
    } catch (error) {
      if (error instanceof AuthorizationError && error.redirectTo) return Response.redirect(error.redirectTo, 302);
      if (error instanceof AuthorizationError) return html("La solicitud de autorización no es válida.", 400);
      return html("No se ha podido verificar la aplicación que solicita acceso.", 400);
    }
    const details = await oauth.describeConsent(authRequest);
    const consent = await oauth.beginConsent(authRequest);
    const title = String(details.clientName || "un cliente MCP").replace(/[&<>"']/g, "");
    const clientOrigin = details.clientDomain ? String(details.clientDomain).replace(/[&<>"']/g, "") : "Dominio del cliente no verificado";
    const redirectHost = String(details.redirectHost || "destino no disponible").replace(/[&<>"']/g, "");
    const requestedScopes = Array.isArray(details.scope) ? details.scope.map(String).filter((scope: string) => ["mcp:read", "mcp:write", "offline_access"].includes(scope)) : ["mcp:read"];
    const scopeChoices = requestedScopes.map((scope: string) => {
      const description = scope === "mcp:read" ? "Consultar mis tareas, mi agenda y mis objetivos" : scope === "mcp:write" ? "Crear, editar, reprogramar, completar y eliminar mis tareas" : "Mantener la conexión mediante tokens de renovación";
      const checked = scope === "mcp:write" ? "" : " checked";
      return '<label><input type="checkbox" name="scope" value="' + escapeHtml(scope) + '"' + checked + '> ' + description + '</label><br>';
    }).join("");
    return html(`<h1>Conectar Rumbo</h1><p><strong>${title}</strong> (${clientOrigin}) solicita acceso a tus datos.</p><p>Los permisos se entregarán a: <strong>${redirectHost}</strong>.</p>${details.redirectIsLoopback ? "<p><strong>Atención:</strong> el acceso se enviará a una aplicación en tu propio dispositivo. Continúa solo si acabas de iniciar la conexión desde ella.</p>" : ""}<form method="post" action="/authorize"><input type="hidden" name="handle" value="${escapeHtml(String(consent.handle))}">${scopeChoices}<p><label>Correo de tu cuenta Rumbo<br><input id="email" type="email" autocomplete="username" required style="width:100%;padding:10px"></label></p><p><label>Contraseña<br><input id="password" type="password" autocomplete="current-password" required style="width:100%;padding:10px"></label></p><button id="allow" type="button">Iniciar sesión y autorizar</button> <button type="submit" name="deny" value="1">Denegar</button><p id="status" role="status"></p></form><script type="module">
import {initializeApp} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {getAuth,signInWithEmailAndPassword,setPersistence,inMemoryPersistence} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
const app=initializeApp({apiKey:"${env.FIREBASE_API_KEY}",authDomain:"${env.FIREBASE_PROJECT_ID}.firebaseapp.com",projectId:"${env.FIREBASE_PROJECT_ID}"});
const auth=getAuth(app);
await setPersistence(auth,inMemoryPersistence);
document.getElementById("allow").addEventListener("click",async()=>{
 const status=document.getElementById("status"),button=document.getElementById("allow");button.disabled=true;status.textContent="Verificando cuenta…";
 try{const cred=await signInWithEmailAndPassword(auth,document.getElementById("email").value,document.getElementById("password").value);const idToken=await cred.user.getIdToken(true);const refreshToken=cred.user.refreshToken;const form=document.querySelector("form");const data=new FormData();data.append("handle",form.elements.handle.value);form.querySelectorAll("input[name=scope]:checked").forEach(x=>data.append("scope",x.value));data.append("idToken",idToken);data.append("refreshToken",refreshToken);const response=await fetch("/authorize",{method:"POST",body:data,credentials:"same-origin"});if(response.redirected){location.assign(response.url);return}const result=await response.text();status.textContent=result||"No se pudo completar la conexión."}catch(e){status.textContent="No se ha podido iniciar sesión. Comprueba tus credenciales y vuelve a intentarlo."}finally{button.disabled=false}
});
</script><p style="font-size:13px;color:#68778a">La contraseña se envía directamente a Firebase Authentication mediante su SDK oficial. Rumbo no la almacena ni la registra. Solo se conserva el token de renovación cifrado en el almacenamiento OAuth del servidor.</p>`, 200, consent.headers);
  }
  if (request.method === "POST") {
    let bounded: Request;
    try {
      bounded = await limitRequestBody(request, 12000);
    } catch {
      return html("Solicitud demasiado grande.", 413);
    }
    if (!bounded.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data;")) {
      return html("Formato de solicitud no válido.", 415);
    }
    const oauthRequest = bounded.clone();
    let form: FormData;
    try {
      form = await bounded.formData();
    } catch {
      return html("No se ha podido leer la solicitud.", 400);
    }
    const handle = String(form.get("handle") || "");
    if (!handle || handle.length > 512) return html("Solicitud de autorización no válida.", 400);
    if (form.get("deny")) {
      try {
        const denied = await oauth.denyConsent(oauthRequest, handle);
        return new Response(null, { status: 302, headers: denied.headers });
      } catch (error) {
        if (error instanceof AuthorizationError) return html("La solicitud ha caducado o ya se ha utilizado. Vuelve a iniciar la conexión.", 400);
        throw error;
      }
    }
    const idToken = String(form.get("idToken") || "");
    const refreshToken = String(form.get("refreshToken") || "");
    if (!idToken || !refreshToken || idToken.length > 5000 || refreshToken.length > 5000) return html("No se ha recibido una sesión válida.", 400);
    const { payload } = await jwtVerify(idToken, FIREBASE_KEYS, { audience: env.FIREBASE_PROJECT_ID, issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}` });
    if (!payload.sub || typeof payload.sub !== "string" || payload.sub.length > 128) return html("La identidad de Firebase no es válida.", 401);
    const refreshedIdToken = await firebaseToken(env, refreshToken);
    const { payload: refreshedPayload } = await jwtVerify(refreshedIdToken, FIREBASE_KEYS, { audience: env.FIREBASE_PROJECT_ID, issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}` });
    if (refreshedPayload.sub !== payload.sub) return html("La sesión de renovación no pertenece a la misma cuenta.", 401);
    const selected = form.getAll("scope").map(String).filter(s => s === "mcp:read" || s === "mcp:write" || s === "offline_access");
    if (!selected.includes("mcp:read")) return html("Debes autorizar al menos el acceso de lectura.", 400);
    let approved: Awaited<ReturnType<typeof oauth.approveConsent>>;
    try {
      approved = await oauth.approveConsent(oauthRequest, handle, { scope: selected });
    } catch (error) {
      if (error instanceof AuthorizationError) return html("La solicitud ha caducado o ya se ha utilizado, o los permisos no coinciden. Vuelve a iniciar la conexión.", 400);
      throw error;
    }
    const { redirectTo } = await oauth.completeAuthorization({
      request: approved.request,
      userId: payload.sub,
      metadata: { email: typeof payload.email === "string" ? payload.email : "" },
      scope: approved.request.scope,
      props: { userId: payload.sub, email: typeof payload.email === "string" ? payload.email : undefined, refreshToken } satisfies AuthProps,
    });
    approved.headers.set("Location", redirectTo);
    return new Response(null, { status: 302, headers: approved.headers });
  }
  return new Response("Method not allowed", { status: 405 });
}

async function firebaseToken(env: Env, refreshToken: string) {
  const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }) });
  if (!res.ok) throw new Error("No se pudo renovar la sesión de Firebase.");
  return (await res.json() as { id_token: string }).id_token;
}
function encodeValue(v: any): any {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeValue) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encodeValue(x)])) } };
}
function decodeValue(v: any): any {
  if (!v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decodeValue);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, decodeValue(x)]));
  return null;
}
async function readDoc(env: Env, token: string, uid: string, key: "tasks" | "goals") {
  const name = `projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/users/${encodeURIComponent(uid)}/data/${key}`;
  const res = await fetch(`https://firestore.googleapis.com/v1/${name}`, { headers: { authorization: `Bearer ${token}` } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Firestore ha rechazado la lectura.");
  const raw = await res.json() as any;
  return { data: Object.fromEntries(Object.entries(raw.fields || {}).map(([k, v]) => [k, decodeValue(v)])), updateTime: raw.updateTime, name };
}
async function writeDoc(env: Env, token: string, doc: any, data: any) {
  if (!doc?.updateTime) throw new Error("El documento aún no existe. Abre Rumbo y crea primero tus datos.");
  const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encodeValue(v)]));
  const url = `https://firestore.googleapis.com/v1/${doc.name}?currentDocument.updateTime=${encodeURIComponent(doc.updateTime)}&updateMask.fieldPaths=list&updateMask.fieldPaths=_u`;
  const res = await fetch(url, { method: "PATCH", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ fields }) });
  if (res.status === 409 || res.status === 412) throw new Error("Tus datos han cambiado en otro dispositivo. Vuelve a intentarlo.");
  if (!res.ok) throw new Error("Firestore no ha permitido guardar el cambio.");
  return res.json();
}
function createServer(env: Env, scopes: string | string[]) {
  const grantedScopes = Array.isArray(scopes) ? scopes : scopes.split(/\s+/);
  const auth = getMcpAuthContext()?.props as AuthProps | undefined;
  if (!auth?.userId || !auth.refreshToken) throw new Error("Sesión MCP no válida.");
  const server = new McpServer({ name: "rumbo", version: "0.1.0" });
  server.registerTool("list_tasks", { description: "Consulta las tareas del usuario autenticado en Rumbo. Nunca permite elegir un UID.", inputSchema: z.object({ includeCompleted: z.boolean().optional() }) }, async ({ includeCompleted }) => {
    const token = await firebaseToken(env, auth.refreshToken);
    const doc = await readDoc(env, token, auth.userId, "tasks");
    const list = (Array.isArray(doc?.data.list) ? doc.data.list : []).filter((t: any) => includeCompleted || !t.done).slice(0, 100);
    return { content: [{ type: "text", text: JSON.stringify(list) }] };
  });
  server.registerTool("get_goals", { description: "Consulta los objetivos del usuario autenticado en Rumbo.", inputSchema: z.object({}) }, async () => {
    const token = await firebaseToken(env, auth.refreshToken);
    const doc = await readDoc(env, token, auth.userId, "goals");
    return { content: [{ type: "text", text: JSON.stringify((Array.isArray(doc?.data.list) ? doc.data.list : []).slice(0, 50)) }] };
  });
  server.registerTool("create_task", { description: "Crea una tarea en la cuenta Rumbo del usuario autenticado. Usar solo cuando el usuario lo solicite expresamente.", inputSchema: z.object({ title: z.string().min(1).max(160), date: z.string().refine((value) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const parsed = new Date(value + "T00:00:00.000Z"); return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value; }, "Fecha no válida.").optional() }) }, async ({ title, date }) => {
    if (!grantedScopes.includes("mcp:write")) throw new Error("Esta conexión solo tiene permiso de lectura.");
    if (!title.trim()) throw new Error("El título no puede estar vacío.");
    const token = await firebaseToken(env, auth.refreshToken);
    const doc = await readDoc(env, token, auth.userId, "tasks");
    if (!doc) throw new Error("Abre Rumbo una vez para inicializar tus datos antes de crear tareas.");
    const list = Array.isArray(doc.data.list) ? doc.data.list : [];
    const item = { id: crypto.randomUUID(), t: title.trim(), date: date || localToday(), time: null, reminder: false, done: false };
    await writeDoc(env, token, doc, { ...doc.data, list: [...list, item], _u: Date.now() });
    return { content: [{ type: "text", text: `Tarea creada: ${item.t} (${item.date}).` }] };
  });
  server.registerTool("update_task_status", { description: "Marca una tarea del usuario autenticado como completada o pendiente. Usar solo cuando el usuario lo solicite expresamente.", inputSchema: z.object({ taskId: z.string().min(1).max(128), done: z.boolean() }) }, async ({ taskId, done }) => {
    if (!grantedScopes.includes("mcp:write")) throw new Error("Esta conexión solo tiene permiso de lectura.");
    const token = await firebaseToken(env, auth.refreshToken);
    const doc = await readDoc(env, token, auth.userId, "tasks");
    if (!doc) throw new Error("No hay tareas en Rumbo.");
    const list = Array.isArray(doc.data.list) ? doc.data.list : [];
    const task = list.find((t: any) => t.id === taskId);
    if (!task) throw new Error("No se encontró esa tarea en tu cuenta.");
    task.done = done;
    await writeDoc(env, token, doc, { ...doc.data, list, _u: Date.now() });
    return { content: [{ type: "text", text: `Tarea actualizada: ${task.t}.` }] };
  });

  const localToday = () => { const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()); const part = (type: string) => parts.find((p) => p.type === type)?.value || ""; return `${part("year")}-${part("month")}-${part("day")}`; };
  const validDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value + "T00:00:00.000Z");
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };
  const validTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  server.registerTool("get_today", {
    description: "Consulta las tareas y elementos de agenda de hoy en la cuenta Rumbo autenticada.",
    inputSchema: z.object({ date: z.string().optional() })
  }, async ({ date }) => {
    const day = date || localToday();
    if (!validDate(day)) throw new Error("Fecha no válida. Usa AAAA-MM-DD.");
    const token = await firebaseToken(env, auth.refreshToken);
    const doc = await readDoc(env, token, auth.userId, "tasks");
    const items = (Array.isArray(doc?.data.list) ? doc.data.list : [])
      .filter((t: any) => t.date === day)
      .sort((a: any, b: any) => (a.time || "").localeCompare(b.time || ""));
    return { content: [{ type: "text", text: JSON.stringify({ date: day, items }) }] };
  });
  server.registerTool("list_calendar_events", {
    description: "Consulta la agenda de Rumbo entre dos fechas. La agenda actual se compone de tareas fechadas; no existe todavía un tipo de evento independiente.",
    inputSchema: z.object({ from: z.string(), to: z.string() })
  }, async ({ from, to }) => {
    if (!validDate(from) || !validDate(to) || from > to) throw new Error("Rango de fechas no válido.");
    const span = (Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000;
    if (span > 93) throw new Error("Consulta un máximo de 94 días cada vez.");
    const token = await firebaseToken(env, auth.refreshToken);
    const doc = await readDoc(env, token, auth.userId, "tasks");
    const items = (Array.isArray(doc?.data.list) ? doc.data.list : [])
      .filter((t: any) => typeof t.date === "string" && t.date >= from && t.date <= to)
      .sort((a: any, b: any) => (a.date || "").localeCompare(b.date || "") || (a.time || "").localeCompare(b.time || ""));
    return { content: [{ type: "text", text: JSON.stringify({ from, to, items: items.slice(0, 300) }) }] };
  });
  server.registerTool("create_calendar_event", {
    description: "Añade un elemento a la agenda de Rumbo. La agenda actual reutiliza el modelo de tareas y sus campos de fecha y hora. Requiere mcp:write.",
    inputSchema: z.object({
      title: z.string().min(1).max(160),
      date: z.string(),
      time: z.string().nullable().optional(),
      reminder: z.boolean().optional()
    })
  }, async ({ title, date, time, reminder }) => {
    if (!grantedScopes.includes("mcp:write")) throw new Error("Esta conexión solo tiene permiso de lectura.");
    if (!title.trim() || !validDate(date)) throw new Error("Título o fecha no válidos.");
    if (time && !validTime(time)) throw new Error("Hora no válida. Usa HH:MM.");
    const token = await firebaseToken(env, auth.refreshToken);
    const doc = await readDoc(env, token, auth.userId, "tasks");
    if (!doc) throw new Error("Abre Rumbo una vez para inicializar tus datos antes de crear elementos de agenda.");
    const list = Array.isArray(doc.data.list) ? doc.data.list : [];
    const item = { id: crypto.randomUUID(), t: title.trim(), date, time: time || null, reminder: !!reminder && !!time, done: false };
    await writeDoc(env, token, doc, { ...doc.data, list: [...list, item], _u: Date.now() });
    return { content: [{ type: "text", text: JSON.stringify({ created: true, item }) }] };
  });
  server.registerTool("update_task", {
    description: "Edita el título, fecha, hora o recordatorio de una tarea existente en la cuenta Rumbo autenticada. Requiere mcp:write.",
    inputSchema: z.object({
      taskId: z.string().min(1).max(128),
      title: z.string().min(1).max(160).optional(),
      date: z.string().optional(),
      time: z.string().nullable().optional(),
      reminder: z.boolean().optional()
    })
  }, async ({ taskId, title, date, time, reminder }) => {
    if (!grantedScopes.includes("mcp:write")) throw new Error("Esta conexión solo tiene permiso de lectura.");
    if (date !== undefined && !validDate(date)) throw new Error("Fecha no válida. Usa AAAA-MM-DD.");
    if (time !== undefined && time !== null && !validTime(time)) throw new Error("Hora no válida. Usa HH:MM.");
    if (title !== undefined && !title.trim()) throw new Error("El título no puede estar vacío.");
    const token = await firebaseToken(env, auth.refreshToken);
    const doc = await readDoc(env, token, auth.userId, "tasks");
    if (!doc) throw new Error("No hay tareas en Rumbo.");
    const list = Array.isArray(doc.data.list) ? doc.data.list : [];
    const task = list.find((t: any) => t.id === taskId);
    if (!task) throw new Error("No se encontró esa tarea en tu cuenta.");
    if (title !== undefined) task.t = title.trim();
    if (date !== undefined) task.date = date;
    if (time !== undefined) task.time = time;
    if (reminder !== undefined) task.reminder = reminder && !!task.time;
    await writeDoc(env, token, doc, { ...doc.data, list, _u: Date.now() });
    return { content: [{ type: "text", text: JSON.stringify({ updated: true, task }) }] };
  });
  server.registerTool("delete_task", {
    description: "Elimina una tarea de la cuenta Rumbo autenticada. Requiere mcp:write. Usar solo si el usuario pide eliminarla expresamente.",
    inputSchema: z.object({ taskId: z.string().min(1).max(128) })
  }, async ({ taskId }) => {
    if (!grantedScopes.includes("mcp:write")) throw new Error("Esta conexión solo tiene permiso de lectura.");
    const token = await firebaseToken(env, auth.refreshToken);
    const doc = await readDoc(env, token, auth.userId, "tasks");
    if (!doc) throw new Error("No hay tareas en Rumbo.");
    const list = Array.isArray(doc.data.list) ? doc.data.list : [];
    const task = list.find((t: any) => t.id === taskId);
    if (!task) throw new Error("No se encontró esa tarea en tu cuenta.");
    const next = list.filter((t: any) => t.id !== taskId);
    await writeDoc(env, token, doc, { ...doc.data, list: next, _u: Date.now() });
    return { content: [{ type: "text", text: "Tarea eliminada: " + task.t }] };
  });
  return server;
}
const provider = new OAuthProvider<Env>({
  apiRoute: "/mcp",
  apiHandler: { fetch: async (request: Request, env: Env, ctx: any) => {
    if (request.method === "POST") {
      try {
        request = await limitRequestBody(request, 64000);
      } catch {
        return new Response("Request too large", { status: 413, headers: { "cache-control": "no-store" } });
      }
    }
    if (!ctx.auth?.scope?.includes("mcp:read")) return new Response("Insufficient scope", { status: 403 });
    if (!ctx.props?.userId || !ctx.props?.refreshToken) return new Response("Unauthorized", { status: 401 });
    const handler = createMcpHandler(() => createServer(env, ctx.auth.scope), { route: "/mcp", corsOptions: false, authContext: { props: ctx.props } });
    return handler.fetch(request);
  } },
  defaultHandler: { fetch: async (request: Request, env: Env) => {
    const url = new URL(request.url);
    if (url.pathname === "/authorize") return authorize(request, env);
    return new Response("Not found", { status: 404 });
  } },
  authorizeEndpoint: "/authorize",
  tokenEndpoint: "/oauth/token",
  scopesSupported: ["mcp:read", "mcp:write", "offline_access"],
  resourceMetadata: { resource: "https://rumbo-mcp.rummbo-app.workers.dev/mcp", authorization_servers: ["https://rumbo-mcp.rummbo-app.workers.dev"] },
  requiredScopes: ["mcp:read"],
  clientIdMetadataDocumentEnabled: true,
});
export default provider;
