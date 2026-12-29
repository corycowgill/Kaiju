// The first visit's street (firstStreet.js). On its own, so that it need not wait for the game's other texts.
const rows = `
WELCOME TO|TE DAMOS LA BIENVENIDA A|BIENVENUE DANS|ようこそ|欢迎来到
WALK DOWN THE STREET|CAMINA POR LA CALLE|DESCENDEZ LA RUE|通りを進め|向前走
BRING THAT BUILDING DOWN|DERRIBA ESE EDIFICIO|ABATTEZ CET IMMEUBLE|あのビルを倒せ|击倒那座建筑
PICK UP THE BUS|LEVANTA EL AUTOBÚS|SOULEVEZ LE BUS|バスをつかめ|抓起公交车
THROW IT AT THE TANK|LÁNZALO AL TANQUE|LANCEZ-LE SUR LE CHAR|戦車に投げろ|投向坦克
BURN THE TANKS|QUEMA LOS TANQUES|BRÛLEZ LES CHARS|戦車を燃やせ|熔化坦克
LEVEL THE WHOLE STREET|ARRASA TODA LA CALLE|RASEZ TOUTE LA RUE|通りを全て破壊しろ|摧毁整条街
THAT WAS ONE STREET|ESO FUE SOLO UNA CALLE|CE N'ÉTAIT QU'UNE RUE|これは一つの通り|这只是一条街
SIX CITIES ARE WAITING|TE ESPERAN SEIS CIUDADES|SIX VILLES VOUS ATTENDENT|6つの都市が待つ|六座城市在等你
PLAY THE GAME|JUGAR|JOUER|ゲームを開始|开始游戏
`;
export default rows;
/** What the street also says, in the words the rest of the game uses (tools/first_street_test.mjs holds the two alike). */
export const SAME = `
SKIP|SALTAR|PASSER|スキップ|跳过
MOVE|MOVER|DÉPLACER|移動|移动
SMASH|APLASTAR|ÉCRASER|破壊|粉碎
GRAB|AGARRAR|SAISIR|つかみ|抓取
THROW|LANZAR|LANCER|投げる|投掷
BEAM|RAYO|RAYON|ビーム|光束
ULT|ULTI|ULTI|必殺|终极
LOADING|CARGANDO|CHARGEMENT|読み込み中|加载中
`;
