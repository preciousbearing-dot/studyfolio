'use strict';
/* The only door to Android. In a plain browser these are null and the app still runs. */
const nativePlugin=name=>{const c=window.Capacitor;if(!c)return null;try{return(c.Plugins&&c.Plugins[name])||(c.registerPlugin?c.registerPlugin(name):null)}catch(e){return null}};
const AppPlugin=nativePlugin('App');
const Updater=nativePlugin('StudyFolioUpdate');
/* turning the phone (spec EDGE-30): turnable({ on }) lets the open notebook turn with the phone, or keeps the app upright */
const NativeScreen=nativePlugin('StudyFolioScreen');
/* the phone's clipboard (spec TYPE-10, TYPE-11): read() gives { text }, write({ text }) */
const NativeClip=nativePlugin('StudyFolioClipboard');
/* the AI services (src/js/ai.js): it holds the keys and makes the calls; the page only names a service */
const NativeAI=nativePlugin('StudyFolioAI');
/* the phone's voice (src/js/voice.js): speak({ id, text, rate }), stop(), awake({ on }) */
const NativeVoice=nativePlugin('StudyFolioVoice');
