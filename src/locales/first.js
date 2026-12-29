// The first visit's street (firstStreet.js). On its own, so that it need not wait for the game's other texts.
const rows = `
WELCOME TO|TE DAMOS LA BIENVENIDA A|BIENVENUE DANS|ようこそ|欢迎来到
WALK DOWN THE STREET|CAMINA POR LA CALLE|DESCENDEZ LA RUE|通りを進め|向前走
BRING THAT BUILDING DOWN|DERRIBA ESE EDIFICIO|ABATTEZ CET IMMEUBLE|あのビルを倒せ|击倒那座建筑
PICK UP THE BUS|LEVANTA EL AUTOBÚS|SOULEVEZ LE BUS|バスをつかめ|抓起公交车
THROW IT AT THE TANK|LÁNZALO AL TANQUE|LANCEZ-LE SUR LE CHAR|戦車に投げろ|投向坦克
BURN THE TANKS|QUEMA LOS TANQUES|BRÛLEZ LES CHARS|戦車を燃やせ|熔化坦克
LEVEL THE WHOLE STREET|ARRASA TODA LA CALLE|RASEZ TOUTE LA RUE|通りを全て破壊しろ|摧毁整条街
LET THE / DESTRUCTION / BEGIN!!!|¡QUE COMIENCE / LA DESTRUCCIÓN!!!|QUE LA / DESTRUCTION / COMMENCE!!!|さあ / 破壊の / 始まりだ!!!|现在 / 大破坏 / 开始!!!
SKIP TUTORIAL|SALTAR TUTORIAL|PASSER LE TUTORIEL|チュートリアルをスキップ|跳过教程
`;
export default rows;
/** What the street also says, in the words the rest of the game uses (tools/first_street_test.mjs holds the two alike). */
export const SAME = `
MOVE|MOVER|DÉPLACER|移動|移动
SMASH|APLASTAR|ÉCRASER|破壊|粉碎
GRAB|AGARRAR|SAISIR|つかみ|抓取
THROW|LANZAR|LANCER|投げる|投掷
BEAM|RAYO|RAYON|ビーム|光束
ULT|ULTI|ULTI|必殺|终极
LOADING|CARGANDO|CHARGEMENT|読み込み中|加载中
`;
