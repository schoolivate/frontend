export default async function initLanguageSwitcher(hub){
    const emitter=hub.register("language_switcher","emitter",["i18n_handler"]);
    const listener=hub.register("language_switcher","listener",["i18n_handler"],event=>{});
    window.trigger=async()=>await hub.emit(emitter,{
        type:"language_switch",
        data:{
            lang:"ar"
        }
    });
}