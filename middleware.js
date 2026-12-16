import { parseAcceptLanguage } from "./server/utils.js";
import { renderURL } from "./server/render.js";
import renderables from "./server/renderable.js";
const routes = JSON.parse(renderables["renderable_routes.json"]);
const langData = JSON.parse(renderables["lang.config.json"]);
const languagelessPaths = langData.languageless;
const codeToPrefix = Object.fromEntries(
    langData.languages.map(lang => [lang.code, lang.path_prefix])
);
const prefixToCode = Object.fromEntries(
    langData.languages.map(lang => [lang.path_prefix, lang.code])
);
const prefixes = Object.keys(prefixToCode);
const defaultPrefix = codeToPrefix[langData.default] || langData.default;
export default async function middleware(request) {
    const url = new URL(request.url);
    if (/(index.html|index.htm)\/*$/.test(url.pathname)) {
        url.pathname = url.pathname.replace(/(index.html|index.htm)\/*$/, "");
        return Response.redirect(url, 302);
    }
    const pathname = url.pathname;
    const firstPathPart = url.pathname.split("/").filter(Boolean)[0] || "";
    const secondPathPart = url.pathname.split("/").filter(Boolean)[1] || "";
    var languageUsed = "";
    var prefixUsed = "";
    if (prefixes.includes(firstPathPart)) {
        prefixUsed = firstPathPart;
        languageUsed = prefixToCode[firstPathPart];
    }
    const cookieHeader = (request.headers.get ? request.headers.get('cookie') : request.headers['cookie']) || "";
    if (!languageUsed && languagelessPaths.includes(firstPathPart)) return;
    else if (languageUsed && languagelessPaths.includes(secondPathPart)) {
        url.pathname = pathname.replace(new RegExp("^\\/?" + prefixUsed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\/?"), "/");
        return Response.redirect(url, 302);
    }
    const cookies = Object.fromEntries(
        cookieHeader.split(';').map(c => {
            const [key, ...v] = c.trim().split('=');
            return [key, v.join('=')];
        })
    )
    const hasFileExtension = /\.[a-zA-Z0-9]+$/.test(url.pathname);
    if (languageUsed&&routes.includes(url.pathname.replace(/^\/[^\/]+/,"")+(url.pathname.endsWith("/")?"":hasFileExtension?"":"/")||"/")) return await renderURL(url, request, langData, cookies);
    if (languageUsed&&url.pathname.endsWith(".lang")) {
        const content=renderables[url.pathname.replace(/^\/[^\/]+\/?/,"")];
        return content?new Response(content,{status:200}):null;
    }
    if (url.pathname.endsWith(".lang")) {
        const content=renderables[url.pathname.replace(/^\//,"")];
        return content?new Response(content,{status:200}):null;
    }
    if (languageUsed&&url.pathname.match(/\/[^\/]+\/lang\.config\.json/)?.length>0) {
        const content=renderables["lang.config.json"];
        url.pathname="/lang.config.json";
        return content?Response.redirect(url,302):null;
    }
    if (url.pathname=="/lang.config.json") {
        const content=renderables["lang.config.json"];
        return content?new Response(content,{status:200}):null;
    }
    if (languageUsed) return;
    const cookieLang = cookies['schoolivate_lang'];
    if (cookieLang && codeToPrefix[cookieLang]) {
        url.pathname = `/${codeToPrefix[cookieLang]}${pathname.startsWith("/") ? pathname : "/" + pathname}`;
        return Response.redirect(url, 302);
    } else if (cookieLang) {
        url.pathname = `/${defaultPrefix}${pathname.startsWith("/") ? pathname : "/" + pathname}`;
        return Response.redirect(url, 302);
    }
    const acceptLangs = parseAcceptLanguage((request.headers.get('accept-language') || langData.default));
    const matchedLang = langData.languages.find(l =>
        acceptLangs.some(lang => lang.range === l.code || l.code === lang.range.split(/_|-/)[0])
    );
    const targetPrefix = matchedLang ? codeToPrefix[matchedLang.code] : defaultPrefix;
    url.pathname = `/${targetPrefix}${pathname.startsWith("/") ? pathname : "/" + pathname}`;
    return Response.redirect(url, 302);
}
export const config = {
    matcher: ['/((?!assets(?:/|$)|lib(?:/|$)).*)'],
    runtime: "nodejs"
};