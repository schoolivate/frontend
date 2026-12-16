export default async function initLanguageSwitcher(hub){
    const emitter=hub.register("language_switcher","emitter",["navigator","i18n_handler"]);
    const listener=hub.register("language_switcher","listener",["navigator","i18n_handler"],event=>{});
    await hub.emit(emitter,{
        type:"language_switch",
        data:{
            lang:"ar"
        }
    });
}