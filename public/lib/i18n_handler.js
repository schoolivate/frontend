const state={
    machines:{},
    currentLang:null
};
const variables={
    //...
};
const formatters={
    //...
};
export default async function initI18n(hub){
    const langConfig=await(await fetch("/lang.config.json")).json();
    const currentLang=(new URL(window.location.href)).pathname.split("/").filter(Boolean)[0];
    state.currentLang=langConfig.languages.find(lang=>lang.path_prefix==currentLang)?.code||langConfig.default;
    const getLangFile=(url,lang)=>{
        const urlParts=url.pathname.split("/").filter(Boolean);
        const path=urlParts[urlParts.length-1].includes(".")?urlParts.slice(0,urlParts.length-1).join("/"):urlParts.join("/");
        const finalURL=new URL(url);
        finalURL.pathname=(path?"/"+path:"")+"/"+lang;
        return finalURL;
    };
    const emitter=hub.register("i18n_handler","emitter",["navigator","language_switcher"]);
    const listener=hub.register("i18n_handler","listener",["navigator","language_switcher"],async event=>{
        if (event.src=="navigator") {
            const payload=event.payload;
            if (payload.type=="navigation") {
                const key=payload.data.url.pathname.split("/").filter(Boolean).slice(1).join("/");
                if (!state.machines[key]) {
                    const i18n=new I18N({
                        getSupport:code=>langConfig.languages.findIndex(lang=>lang.code==code||(lang.code==code.split("-")[0]&&lang.region==code.split("-")[1]))!=-1,
                        getData:async code=>await(await fetch(getLangFile(payload.data.url,langConfig.languages.find(lang=>lang.code==code||(lang.code==code.split("-")[0]&&lang.region==code.split("-")[1])).lang_file))).text(),
                        variables,
                        formatters
                    });
                    state.machines[key]=i18n;
                }
                const currentI18n=state.machines[key];
                state.currentLang=langConfig.languages.find(lang=>lang.path_prefix==window.location.pathname.split("/").filter(Boolean)[0]).code;
                const language=await currentI18n.getLanguageAsync(state.currentLang);
                language.use();
                document.documentElement.dir=langConfig.languages.find(lang=>lang.code==state.currentLang).rtl?"rtl":"ltr";
                document.documentElement.lang=state.currentLang;
            }
        } else if (event.src=="language_switcher") {
            const payload=event.payload;
            if (payload.type=="language_switch") {
                const key=(new URL(window.location.href)).pathname.split("/").filter(Boolean).slice(1).join("/");
                if (!state.machines[key]) {
                    const i18n=new I18N({
                        getSupport:code=>langConfig.languages.findIndex(lang=>lang.code==code||(lang.code==code.split("-")[0]&&lang.region==code.split("-")[1]))!=-1,
                        getData:async code=>await(await fetch(getLangFile(new URL(window.location.href),langConfig.languages.find(lang=>lang.code==code||(lang.code==code.split("-")[0]&&lang.region==code.split("-")[1])).lang_file))).text(),
                        variables,
                        formatters
                    });
                    state.machines[key]=i18n;
                }
                state.currentLang=payload.data.lang;
                const newURL=new URL(window.location.href);
                newURL.pathname="/"+langConfig.languages.find(lang=>lang.code==payload.data.lang).path_prefix+"/"+newURL.pathname.split("/").filter(Boolean).slice(1).join("/");
                await hub.emit(emitter,{
                    type:"language_switch",
                    data:{
                        url:newURL
                    }
                });
                const currentI18n=state.machines[key];
                const language=await currentI18n.getLanguageAsync(state.currentLang);
                language.use();
                document.documentElement.dir=langConfig.languages.find(lang=>lang.code==state.currentLang).rtl?"rtl":"ltr";
                document.documentElement.lang=state.currentLang;
            } 
        } 
    });
}