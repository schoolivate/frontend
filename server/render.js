import { parseHTML } from 'linkedom';
import { I18N } from "./i18n.js";
import { isTextMime, getMimeType } from "./utils.js";
import renderables from "./renderable.js";
const routes = JSON.parse(renderables["renderable_routes.json"]);
const loadingData = renderables["loading.html"];
const loadingDocument = parseHTML(loadingData).document;
const [loadingSTYLES, loadingHTML] = [loadingDocument.querySelector("#loading-styles").innerHTML,loadingDocument.querySelector("#loading-html").innerHTML];
const light_theme_color=loadingDocument.querySelector("#light-theme-color").getAttribute("content");
const dark_theme_color=loadingDocument.querySelector("#dark-theme-color").getAttribute("content");
function fillTemplate(template,lang,url,realPath,langData,cookies){
    console.log(template);
    return template
        .replaceAll("[[[LOADING_STYLES]]]",loadingSTYLES)
        .replaceAll("[[[LOADING_HTML]]]",loadingHTML)
        .replaceAll("[[[CONTENT_HTML]]]",renderables[realPath=="/"?"home.html":realPath.replace(/^\//,"").endsWith("/")?realPath.replace(/^\//,"")+"index.html":realPath.replace(/^\//,"")+"/index.html"])
        .replaceAll("[[[LANG]]]",lang.code)
        .replaceAll("[[[DIR]]]",lang.rtl?"rtl":"ltr")
        .replaceAll("[[[LANG_AREA]]]",lang.code+"_"+lang.region)
        .replaceAll("[[[CURRENT_URI]]]", escapeHTML(realPath.replace(/^\//,"")+url.search))
        .replaceAll("[[[ORIGINAL_URI]]]", escapeHTML(realPath.replace(/^\//,"")+cleanParams(url).search))
        .replaceAll("[[[LINK_REL_ALTERNATE]]]",generateAlternates(langData,lang,url,realPath))
        .replaceAll("[[[META_THEME_COLOR]]]",generateThemes(cookies))
        .replaceAll("[[[LIGHT_THEME_COLOR]]]",light_theme_color)
        .replaceAll("[[[DARK_THEME_COLOR]]]",dark_theme_color)
        .replaceAll("[[[THEME]]]",cookies["schoolivate_theme"]||"system")
        .replaceAll("[[[LANG_FONT_STYLES]]]",renderables["lang.styles.css"]);
}
function generateAlternates(langData,lang,url,realPath){
    function once(language, target){
        return `<link rel="alternate" hreflang="${language}" href="${escapeHTML(target)}">`
    }
    var res=[once("x-default","https://schoolivate.vercel.app/"+langData.default+realPath+url.search)];
    for(const pl of langData.languages){
        res.push(once(pl.code,"https://schoolivate.vercel.app/"+pl.code+realPath+url.search));
    }
    return res.join("\n        ");
}
function generateThemes(cookies){
    const theme=cookies["schoolivate_theme"];
    if (theme&&theme!="system") {
        if (theme=="light") {
            return `<meta name="theme-color" content="[[[LIGHT_THEME_COLOR]]]" id="meta-theme-user-light"/>
        <meta name="disabled-theme-color" content="[[[DARK_THEME_COLOR]]]" id="meta-theme-user-dark"/>
        <meta name="disabled-theme-color" content="[[[LIGHT_THEME_COLOR]]]" media="(prefers-color-scheme: light)" id="meta-theme-system-light"/>
        <meta name="disabled-theme-color" content="[[[DARK_THEME_COLOR]]]" media="(prefers-color-scheme: dark)" id="meta-theme-system-dark"/>`;
        } else if (theme=="dark") {
            return `<meta name="disabled-theme-color" content="[[[LIGHT_THEME_COLOR]]]" id="meta-theme-user-light"/>
        <meta name="theme-color" content="[[[DARK_THEME_COLOR]]]" id="meta-theme-user-dark"/>
        <meta name="disabled-theme-color" content="[[[LIGHT_THEME_COLOR]]]" media="(prefers-color-scheme: light)" id="meta-theme-system-light"/>
        <meta name="disabled-theme-color" content="[[[DARK_THEME_COLOR]]]" media="(prefers-color-scheme: dark)" id="meta-theme-system-dark"/>`;
        } 
    } else {
        return `<meta name="disabled-theme-color" content="[[[LIGHT_THEME_COLOR]]]" id="meta-theme-user-light"/>
        <meta name="disabled-theme-color" content="[[[DARK_THEME_COLOR]]]" id="meta-theme-user-dark"/>
        <meta name="theme-color" content="[[[LIGHT_THEME_COLOR]]]" media="(prefers-color-scheme: light)" id="meta-theme-system-light"/>
        <meta name="theme-color" content="[[[DARK_THEME_COLOR]]]" media="(prefers-color-scheme: dark)" id="meta-theme-system-dark"/>`
    }
}
function escapeHTML(str){
    return str.replace(/[&<>'"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'}[c]));
}
const ALLOWED_PARAMS = new Set(['sort', 'page', 'id']);
function cleanParams(url) {
    const cloned = new URL(url.toString());
    for (const key of Array.from(cloned.searchParams.keys())) {
        if (!ALLOWED_PARAMS.has(key)) {
            cloned.searchParams.delete(key);
        }
    }
    return cloned;
}
function getLangFilePath(dirPrefix, code, langData) {
    const entry = langData.languages.find(
        (lang) => lang.code === code || `${lang.code}-${lang.region}` === code
    );
    return `${dirPrefix}${entry.lang_file}`;
}
export async function renderURL(url, request, langData, cookies){
    var realPath=url.pathname.replace(/^\/\w+/,"");
    realPath=(realPath.startsWith("/")?realPath:"/"+realPath)||"/";
    const hasFileExtension = /\.[a-zA-Z0-9]+$/.test(realPath);
    if (!hasFileExtension && !realPath.endsWith("/")) {
        realPath += "/";
    }
    const langUsed=url.pathname.match(/^\/\w+/)[0].slice(1);
    const headers = new Headers(request.headers);
    headers.set('x-internal-request', '1');
    headers.delete('if-none-match');
    headers.delete('if-modified-since');
    headers.delete('host');
    headers.delete('accept-encoding');
    const p=realPath.split("/").filter(Boolean);
    var type="text/html";
    if(p.length>0&&p[p.length-1].includes(".")){
        type=getMimeType(p[p.length-1]);
    }
    if (["HEAD","OPTIONS"].includes(request.method)||!routes.includes(realPath)) {
        const cleanHeaders = new Headers();
        cleanHeaders.set("content-type",type);
        return new Response(null, {
            status: 200,
            headers: cleanHeaders
        });
    }
    const isText=isTextMime(type);
    const cleanPath = realPath.replace(/^\/+/, "");
    const filepath = hasFileExtension
    ? cleanPath
    : cleanPath === "" || cleanPath.endsWith("/")
        ? `${cleanPath}index.html`
        : `${cleanPath}/index.html`;
    const template=isText?renderables[filepath]:null;
    var data = isText?fillTemplate(template,langData.languages.find(lang=>lang.code==langUsed||lang.code+"-"+lang.region==langUsed),url,realPath,langData,cookies):null;
    if(!hasFileExtension){
        const activeLang = langData.languages.find(lang=>lang.code === langUsed || `${lang.code}-${lang.region}` === langUsed);
        data = fillTemplate(renderables["index.html"], activeLang, url, realPath, langData, cookies);
        const { document } = parseHTML(data);
        const initParams = JSON.parse(document.getElementById("i18n-init-vars")?.innerText || "{}")?.[langUsed] || {};
        console.log(getLangFilePath(dirPrefix, code, langData));
        const makeI18N = (dirPrefix) =>
            new I18N(document, {
                getSupport: (code) =>
                    Boolean(langData.languages.find((lang) => lang.code === code || `${lang.code}-${lang.region}` === code)),
                getData: (code) =>
                    fillTemplate(
                        renderables[getLangFilePath(dirPrefix, code, langData)],
                        activeLang,
                        url,
                        realPath,
                        langData,
                        cookies
                    ),
                init_params: initParams,
            });
        if (realPath !== "/") {
            const homeI18N = makeI18N("home/");
            const homeLang = await homeI18N.getLanguageAsync(langUsed);
            homeLang.use();
        }
        const pageI18N = makeI18N(realPath.replace(/^\//, ""));
        const pageLang = await pageI18N.getLanguageAsync(langUsed);
        pageLang.use();
        return new Response(document.toString(), {
            status: 200,
            headers: {
                "Content-Type": "text/html; charset=utf-8",
                "Cache-Control": "public, max-age=0, must-revalidate",
            },
        });
    } else if (isText) {
        const genericI18n = new I18N(null,{
            getSupport:code=>Boolean(langData.languages.find(lang=>lang.code==code||lang.code+"-"+lang.region==code)),
            getData:code=>fillTemplate(renderables[realPath.replace(/^\/+|[^/]+$/g, "") + langData.languages.find(l => l.code == code || l.code + "-" + l.region == code).lang_file],langData.languages.find(lang=>lang.code==langUsed||lang.code+"-"+lang.region==langUsed),url,realPath,langData,cookies),
            init_params:{}
        });
        const l = await genericI18n.getLanguageAsync(langUsed);
        l.use();
        const localized=data.replace(/i18n=[^"\/']+/g,m=>{
            return genericI18n.resolve(m.replace(/^i18n=/,""));
        });
        const genericHeaders = new Headers();
        genericHeaders.set("content-type",type);
        return new Response(localized, {
            status: 200,
            headers: genericHeaders
        });
    } else {
        const genericHeaders = new Headers();
        genericHeaders.set("content-type",type);
        return new Response(renderables[realPath.replace(/^\//,"")], {
            status: 200,
            headers: genericHeaders
        });
    }
}