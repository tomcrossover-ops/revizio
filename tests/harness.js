const { JSDOM, VirtualConsole } = require('jsdom'); const fs = require('fs');
const dir = require('path').join(__dirname, '..') + '/';
exports.make = function make({ store, fetchImpl, sw, forceEx } = {}) {
  const html = fs.readFileSync(dir + 'index.html', 'utf8').replace(/<script src="[^"]+"><\/script>/g, '');
  const errors = []; const vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push(e.message));
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window; w.scrollTo = () => {};
  if (store) w.localStorage.setItem('revizio.v1', JSON.stringify(store));
  w.fetch = fetchImpl || (async () => { throw new Error('no fetch'); });
  const real = w.setTimeout.bind(w); w.setTimeout = (f, ms, ...a) => real(f, Math.min(ms || 0, 3), ...a);
  w.REVIZIO_NOGUARD = true; w.REVIZIO_NOSHUFFLE = true; w.confirm = () => true; w.prompt = () => 'Mon paquet';
  w.URL.createObjectURL = () => 'blob:x'; w.HTMLAnchorElement.prototype.click = function () { w.__clicked = this.download; };
  if (sw) Object.defineProperty(w.navigator, 'serviceWorker', { value: sw });
  let code = ['core.js', 'theme.js', 'speech.js', 'ai.js', 'catalog.js', 'learn.js', 'exercise.js', 'cards.js', 'session.js', 'pack.js', 'chapter.js', 'calc.js', 'conv.js', 'atelier.js', 'geo.js', 'geofig.js', 'geoscreen.js', 'convscreen.js', 'gramlex.js', 'gram.js', 'gramscreen.js', 'app.js'].map(f => fs.readFileSync(dir + f, 'utf8')).join('\n') +
    '\n;window.__t={CARD_RULES,revNote,dirsOf,revAmbiguous,hintOf,methodHint,micErrMsg,micListen,pickWithMethod,capGuides,isMethodQ,uniqueQs,qKey,pickExercises,pickTrain,smartPlan,applyCorrections,applyBackup,backupData,sayBtnsLang,enrichAudio,exLabel,lexFind,qHtml,frontSay,sayText,speakable,speak,sayBtns,reserveCount,newAllowedKeys,importPack,courseFromPack,loadPackIndex,buildSession,sameAnswer,isNumAnswer,firstNumber,keywordFeedback,normQuestions,renderExercise,sfx,confetti,answerText,addXP,mascot,mascotLine,countUp,MASCOT_LINES,goalRingHtml,maybeShowChest,statusHtml,leagueCardHtml,collectionHtml,levelOf,rankOf,playerStats,questState,THEMES,applyTheme,tx,computeBadges,XP_GAIN,GOALS,dailyGoal,STICKERS,drawSticker,smartSizes,checkQuest,onQuizAnswered,nextInterval,gradeItem,dueItems,newCard,validateCard,importCSV,toCSV,parseCSV,cardLevel,streak,realStreak,applyJoker,icsReminder,reminderHour,reminderDue,remindNotify,remindNotifyWanted,homeBanner,LEAGUES,weekStart,rollWeek,leagueState,markActivity,migrate,addDays,today,stateOf,normCards,CATALOG,SUBJECTS,recordQuizResults,courseMastery,recommend,weakQuestions,cardsFromMistakes,skillLevel,prepDays,prepSubjects,suggestChapter,pathNext,pathState,cleanEmoji,cardEmoji,parseJSON,PROVIDERS,switchProvider,callClaude,pingProvider,toOpenAIContent,courseExtras,genOp,calcBuildDiv,calcOk,CALC_FALLBACK,solve,createRun,diagnose,CALC_MSG,calcFallback,calcStats,CALC_OPS,CALC_MAXP,CALC_SERIES,CALC_PASS,CONV_UNITS,CONV_COLS,CONV_LIVEP,convShown,genGram,createGramRun,gramDiagnose,gramMsg,gramState,GRAM_Q,gramTileSub,gramShown,viewGram,viewGramRun,gramFinish,normGram,mergeGram,GRAM_SERIES,GRAM_PASS,GRAM_LIVEP,GRAM_MAXP,GRAM_MAXR,viewConv,viewConvRun,convCurrent,convTileSub,convFrontCols,convTableHtml,CONV_SERIES,CONV_PASS,CONV_MAXP,convState,convFinish,normConv,mergeConv,genConv,solveConv,createConvRun,CONV_MSG,convFallback,convOk,convDiagnose,calcState,calcFinish,viewAtelier,viewAtelierRun,gridHtml,atelierCurrent,atlHintOn,normCalc,mergeCalc,normSeries,mergeSeries,normGeo,mergeGeo,geoState,geoFinish,genQ,checkQ,figCheck,GEO_FAMS,GEO_LIVE,GEO_PALIERS,GEO_SERIES,GEO_PASS,GEO_MAXR,GEO_MSG,GEO_FALLBACK,geoFallback,geoIsect,geoParRel,geoTagBox,geoTagPlace,GEO_TAG,GEO_PGRID,GEO_BIS,figSvg,figHit,figTouch,figLayout,figFromPx,FIG_HIT,viewGeo,viewGeoRun,geoCurrent,geoTileSub,GEO_NAMES,get db(){return db}};';
  /* forceEx : l'écran appelle `genOp(op, p)` dans la portée de l'eval ; ce crochet de test (jamais dans le produit) permet d'imposer l'exercice via window.__forceEx(op, p) */
  /* espion de test (jamais dans le produit) : window.__gramSpy(sentence) reçoit chaque phrase tirée par genGram, pour que les tests de l'écran de grammaire connaissent la solution que l'écran, lui, ne lit pas */
  code = code.replace('function genGram(', 'function genGram(...a0) { const r = genGram0(...a0); if (window.__gramSpy) window.__gramSpy(JSON.parse(JSON.stringify(r))); return r; }\nfunction genGram0(');
  w.eval(forceEx ? code.replace('function genOp(', 'function genOp(op0, p0, rng0) { const f = window.__forceEx; const r = f && f(op0, p0, rng0); return r || genOp0(op0, p0, rng0); }\nfunction genOp0(') : code);
  w.document.addEventListener('click', e => { // les tests anciens cliquaient un choix pour répondre : on valide aussitôt (sauf test dédié : w.REVIZIO_NOAUTOOK)
    if (w.REVIZIO_NOAUTOOK) return; const b = e.target.closest && e.target.closest('.choice[data-k]'), ok = b && w.document.getElementById('ok'); if (ok && !ok.disabled) ok.click();
  });
  return { w, errors, t: w.__t, $: s => w.document.querySelector(s), $$: s => [...w.document.querySelectorAll(s)], wait: ms => new Promise(r => setTimeout(r, ms)),
    go: async h => { w.location.hash = h; await new Promise(r => setTimeout(r, 30)); },
    submit: f => f.dispatchEvent(new w.Event('submit', { cancelable: true })), change: e => e.dispatchEvent(new w.Event('change', { bubbles: true })), input: e => e.dispatchEvent(new w.Event('input', { bubbles: true })) };
};
let fails = 0;
exports.check = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  -> ' + extra)); };
exports.done = () => { console.log(fails ? `\n${fails} ÉCHEC(S)` : '\nTOUT PASSE'); process.exit(fails ? 1 : 0); };
