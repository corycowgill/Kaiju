// English source text | Spanish | French | Japanese | Simplified Chinese.
// Keep interpolation tokens and controller/key glyphs unchanged.
const rows = `
Language|Idioma|Langue|言語|语言
Santa is coming to town|Santa Claus llega a la ciudad|Le père Noël arrive en ville|サンタが街にやってくる|圣诞老人进城来了
Text language|Idioma del texto|Langue du texte|表示言語|文字语言
Audio remains in English.|El audio permanece en inglés.|L’audio reste en anglais.|音声は英語のままです。|语音仍为英语。
Language saved to this player profile.|Idioma guardado en este perfil.|Langue enregistrée dans ce profil.|このプロフィールに言語を保存しました。|已将语言保存到此玩家档案。
Language changed for this session. Browser storage is unavailable.|Idioma cambiado para esta sesión. El almacenamiento no está disponible.|Langue modifiée pour cette session. Le stockage est indisponible.|このセッションの言語を変更しました。ブラウザーに保存できません。|已更改本次游戏的语言。浏览器存储不可用。
Player profile|Perfil de jugador|Profil du joueur|プレイヤープロフィール|玩家档案
Player profiles|Perfiles de jugador|Profils de joueurs|プレイヤープロフィール|玩家档案
Player profile & history|Perfil e historial|Profil et historique|プロフィールと履歴|玩家档案与历史
Press any button|Pulsa cualquier botón|Appuyez sur une touche|いずれかのボタンを押してください|按任意键
Tap to start|Toca para empezar|Touchez pour commencer|タップして開始|点击开始
Select mode|Elige un modo|Choisir un mode|モード選択|选择模式
Kaiju Havoc|Caos Kaiju|Chaos Kaiju|怪獣ハヴォック|怪兽浩劫
Havoc|Caos|Chaos|大暴れ|浩劫
Title Match|Combate por el título|Combat pour le titre|タイトルマッチ|冠军赛
Wrestling|Lucha libre|Catch|プロレス|摔跤
VS Duel|Duelo VS|Duel VS|怪獣対決|怪兽对决
Kaiju Duel|Duelo Kaiju|Duel Kaiju|怪獣対決|怪兽对决
Lone Soldier|Soldado solitario|Soldat solitaire|一人の兵士|孤胆士兵
First Person|Primera persona|Première personne|一人称視点|第一人称
Main event|Combate estelar|Combat principal|メインイベント|主赛
All 6 cities|Las 6 ciudades|Les 6 villes|全6都市|全部6座城市
Local 2 player|2 jugadores locales|2 joueurs en local|ローカル2人対戦|本地双人
Shared screen|Pantalla compartida|Écran partagé|共有画面|共享屏幕
Championship Tour|Gira de campeonatos|Circuit des champions|チャンピオンシップツアー|冠军巡回赛
City Challenges|Desafíos urbanos|Défis urbains|シティチャレンジ|城市挑战
▶ Watch trailer|▶ Ver tráiler|▶ Voir la bande-annonce|▶ トレーラーを見る|▶ 观看预告片
Model Gallery|Galería de modelos|Galerie des modèles|モデルギャラリー|模型展示
Trophy Room|Sala de trofeos|Salle des trophées|トロフィールーム|奖杯室
Choose your fighter|Elige tu luchador|Choisissez votre combattant|ファイター選択|选择斗士
Choose your kaiju|Elige tu kaiju|Choisissez votre kaiju|怪獣を選択|选择怪兽
Choose your opponent|Elige tu oponente|Choisissez votre adversaire|対戦相手を選択|选择对手
Your opponent|Tu oponente|Votre adversaire|対戦相手|你的对手
Fighters|Luchadores|Combattants|ファイター|斗士
Stage|Escenario|Arène|ステージ|场地
Mode|Modo|Mode|モード|模式
Players|Jugadores|Joueurs|プレイヤー|玩家
Local controls|Controles locales|Commandes locales|ローカル操作|本地操作
Controls|Controles|Commandes|操作方法|操作说明
Both players|Ambos jugadores|Les deux joueurs|両プレイヤー|双方玩家
Player 1|Jugador 1|Joueur 1|プレイヤー1|玩家1
Player 2|Jugador 2|Joueur 2|プレイヤー2|玩家2
Solo|En solitario|Solo|1人プレイ|单人
Solo · vs AI|Solo · contra IA|Solo · contre l’IA|1人 · CPU対戦|单人 · 对战电脑
Easy|Fácil|Facile|かんたん|简单
Medium|Medio|Moyen|ふつう|普通
Hard|Difícil|Difficile|むずかしい|困难
Training · learn the moves|Entrenamiento · aprende los movimientos|Entraînement · apprendre les prises|トレーニング · 技を覚える|训练 · 学习招式
Local · 2 players|Local · 2 jugadores|Local · 2 joueurs|ローカル · 2人|本地 · 双人
Auto · connected devices|Auto · dispositivos conectados|Auto · appareils connectés|自動 · 接続中の機器|自动 · 已连接的设备
Shared keyboard|Teclado compartido|Clavier partagé|キーボード共有|共享键盘
P1 keyboard + P2 controller|J1 teclado + J2 mando|J1 clavier + J2 manette|P1キーボード＋P2コントローラー|P1键盘＋P2手柄
Two controllers|Dos mandos|Deux manettes|コントローラー2台|两个手柄
AI rival|Rival IA|Adversaire IA|CPU対戦相手|电脑对手
Choose automatically|Elegir automáticamente|Choix automatique|自動で選択|自动选择
Deploy as|Desplegar como|Unité déployée|出撃ユニット|出战单位
Infantry|Infantería|Infanterie|歩兵|步兵
Rifle|Fusil|Fusil|ライフル|步枪
Tank|Tanque|Char|戦車|坦克
Cannon|Cañón|Canon|主砲|火炮
Helicopter|Helicóptero|Hélicoptère|ヘリコプター|直升机
Autocannon|Cañón automático|Canon automatique|機関砲|机炮
Back|Volver|Retour|戻る|返回
Close|Cerrar|Fermer|閉じる|关闭
Unleash Havoc|Desata el caos|Semez le chaos|大暴れを開始|开始破坏
Ring the bell|Que suene la campana|Sonnez la cloche|ゴングを鳴らせ|敲响比赛钟
Fight|Luchar|Combattre|対戦開始|开始战斗
Local wrestling|Lucha libre local|Catch en local|ローカルプロレス|本地摔跤
Local brawl|Pelea local|Bagarre en local|ローカル乱闘|本地乱斗
Deploy|Desplegar|Déployer|出撃|出战
Quality|Calidad|Qualité|画質|画质
Graphics quality|Calidad gráfica|Qualité graphique|画質設定|画质设置
Low|Baja|Faible|低|低
Med|Media|Moyenne|中|中
High|Alta|Élevée|高|高
Presented by|Presentado por|Présenté par|提供|出品
Raze the city wave after wave while the army throws everything it has at you.|Arrasa la ciudad oleada tras oleada mientras el ejército intenta detenerte.|Rasez la ville vague après vague face à toutes les forces de l’armée.|軍の猛攻をしのぎ、ウェーブごとに街を破壊しよう。|抵御军队的全力进攻，一波接一波地摧毁城市。
Best of three falls for the heavyweight belt, in a ring built downtown.|Disputa el cinturón de peso pesado al mejor de tres caídas en un ring urbano.|Disputez la ceinture poids lourds en deux tombés gagnants dans un ring en pleine ville.|街の中央のリングで、2本先取のヘビー級王座戦。|在市中心擂台争夺重量级腰带，三局两胜。
Two kaiju enter, one leaves. Punch, grapple and throw your rival through the streets.|Dos kaiju entran, uno sale. Golpea, agarra y lanza a tu rival por las calles.|Deux kaiju entrent, un seul repart. Frappez, saisissez et projetez votre rival dans les rues.|生き残る怪獣は1体。打撃、組み技、投げでライバルを倒そう。|两只怪兽决战，只有一只能离开。拳击、擒抱并将对手摔向街道。
Two Kaiju Enter, One Kaiju Leaves. Punch, grapple, and throw your rival through the city.|Dos kaiju entran, uno sale. Golpea, agarra y lanza a tu rival por la ciudad.|Deux kaiju entrent, un seul repart. Frappez, saisissez et projetez votre rival dans la ville.|生き残る怪獣は1体。打撃、組み技、投げで街を舞台に戦おう。|两只怪兽决战，只有一只能离开。拳击、擒抱并将对手摔向城市。
Drop in on foot, in a tank or a gunship and bring a kaiju down yourself.|Despliega a pie, en tanque o helicóptero y derriba tú mismo al kaiju.|Déployez-vous à pied, en char ou en hélicoptère pour abattre un kaiju.|歩兵、戦車、ヘリコプターで出撃し、怪獣を倒そう。|以步兵、坦克或武装直升机出战，亲手击败怪兽。
Defend the city against an AI Kaiju. Pick the kaiju you will face, then your unit.|Defiende la ciudad contra un kaiju IA. Elige tu oponente y luego tu unidad.|Défendez la ville contre un kaiju IA. Choisissez l’adversaire, puis votre unité.|CPU怪獣から街を守ろう。対戦する怪獣と出撃ユニットを選択。|抵御电脑怪兽，保卫城市。先选择怪兽对手，再选择出战单位。
P2 plays as a guest. Results save to the active P1 profile; local matches do not advance solo trophies or campaigns. Keyboard or controllers required.|J2 juega como invitado. Los resultados se guardan en el perfil de J1; las partidas locales no avanzan trofeos ni campañas individuales. Se requiere teclado o mandos.|J2 est invité. Les résultats sont enregistrés dans le profil de J1 ; les parties locales ne font pas progresser les trophées ou campagnes solo. Clavier ou manettes requis.|P2はゲストです。結果はP1のプロフィールに保存されます。ローカル対戦では1人用トロフィーやキャンペーンは進みません。キーボードかコントローラーが必要です。|P2为访客。结果保存到P1的当前档案；本地对战不会推进单人奖杯或战役。需要键盘或手柄。
Local brawl: one fall decides it. Fight in the city ring, grapple and pin, or knock your opponent out.|Pelea local: una caída decide el combate. Lucha en el ring urbano, agarra e inmoviliza o noquea a tu rival.|Bagarre locale : un tombé décide du combat. Luttez dans le ring urbain, immobilisez ou mettez votre rival K.-O.|ローカル乱闘は1本勝負。街のリングで組み合い、フォールかKOで勝利。|本地乱斗一局定胜负。在城市擂台战斗，通过擒抱、压制或击倒对手取胜。
Paused|Pausa|Pause|一時停止|已暂停
Resume|Reanudar|Reprendre|再開|继续
Sound|Sonido|Son|サウンド|声音
On|Activado|Activé|オン|开
Off|Desactivado|Désactivé|オフ|关
Quit to menu|Salir al menú|Retour au menu|メニューに戻る|返回菜单
ESC / START TO RESUME|ESC / START PARA REANUDAR|ESC / START POUR REPRENDRE|ESC / STARTで再開|按ESC / START继续
Choose a power|Elige una mejora|Choisir une amélioration|強化を選択|选择强化
Corner advice|Consejo de esquina|Conseils du coin|コーナーの作戦|场边指导
Defeated|Derrotado|Vaincu|敗北|失败
The military has prevailed...|El ejército ha vencido...|L’armée a triomphé...|軍が勝利した…|军队取得了胜利……
Final score|Puntuación final|Score final|最終スコア|最终得分
High score|Récord|Meilleur score|ハイスコア|最高分
New high score|Nuevo récord|Nouveau record|新記録|新纪录
Waves survived|Oleadas superadas|Vagues survécues|生存ウェーブ数|存活波数
Buildings razed|Edificios arrasados|Bâtiments rasés|破壊した建物|摧毁建筑
Military destroyed|Unidades destruidas|Unités détruites|撃破した軍勢|消灭军队
Civilians trampled|Civiles pisoteados|Civils piétinés|踏みつけた市民|踩踏平民
Time survived|Tiempo sobrevivido|Temps de survie|生存時間|存活时间
Defend the title|Defiende el título|Défendre le titre|王座を防衛|卫冕冠军
Next city|Siguiente ciudad|Ville suivante|次の都市|下一座城市
Mission board|Tablón de misiones|Tableau des missions|ミッション一覧|任务面板
Retry / Next|Reintentar / Siguiente|Réessayer / Suivant|再挑戦 / 次へ|重试 / 下一个
Play again|Jugar otra vez|Rejouer|もう一度プレイ|再玩一次
Change fighter|Cambiar luchador|Changer de combattant|ファイター変更|更换斗士
Change fighters|Cambiar luchadores|Changer les combattants|ファイター変更|更换斗士
Retire champion|Retirar al campeón|Retraite du champion|王者として引退|以冠军身份退役
Back to the locker room|Volver al vestuario|Retour aux vestiaires|控室に戻る|返回休息室
Data warning|Aviso de datos|Avertissement de données|データ通信の注意|流量提醒
This game downloads|Este juego descarga|Ce jeu télécharge|初回プレイ時に|首次游玩将下载
of 3D assets on first play.|de recursos 3D la primera vez.|de ressources 3D au premier lancement.|の3Dデータをダウンロードします。|的3D资源。
THE GAME HIT AN ERROR|EL JUEGO HA TENIDO UN ERROR|LE JEU A RENCONTRÉ UNE ERREUR|エラーが発生しました|游戏发生错误
Your progress is saved. Reload to play on.|Tu progreso está guardado. Recarga para seguir jugando.|Votre progression est enregistrée. Rechargez pour continuer.|進行状況は保存されました。再読み込みして続けてください|进度已保存。重新加载即可继续游戏。
Reload to play on.|Recarga para seguir jugando.|Rechargez pour continuer.|再読み込みして続けてください|重新加载即可继续游戏。
RELOAD THE GAME|RECARGAR EL JUEGO|RECHARGER LE JEU|ゲームを再読み込み|重新加载游戏
Assets are cached after the first download. Wi-Fi recommended.|Los recursos se guardan tras la primera descarga. Se recomienda Wi-Fi.|Les ressources sont mises en cache après le premier téléchargement. Wi-Fi conseillé.|初回ダウンロード後はキャッシュに保存されます。Wi-Fiを推奨します。|首次下载后将缓存资源。建议使用Wi-Fi。
Proceed|Continuar|Continuer|続行|继续
Cancel|Cancelar|Annuler|キャンセル|取消
Summoning|Invocando|Invocation|召喚中|召唤中
Loading|Cargando|Chargement|読み込み中|加载中
Loading kaiju assets|Cargando recursos kaiju|Chargement des ressources kaiju|怪獣データ読み込み中|正在加载怪兽资源
Loading gallery…|Cargando galería…|Chargement de la galerie…|ギャラリー読み込み中…|正在加载模型展示……
Auto-rotate|Rotación automática|Rotation automatique|自動回転|自动旋转
Drag to rotate. Scroll or pinch to zoom.|Arrastra para girar. Desplaza o pellizca para acercar.|Glissez pour tourner. Défilez ou pincez pour zoomer.|ドラッグで回転、スクロールかピンチでズーム。|拖动旋转，滚动或双指缩放。
Rotate to landscape|Gira a horizontal|Tournez en mode paysage|画面を横向きにしてください|请横屏游玩
Kaiju Havoc plays sideways: one thumb moves, the other smashes|Juega en horizontal: un pulgar mueve, el otro golpea|Jouez en paysage : un pouce déplace, l’autre frappe|横向きでプレイ：片手で移動、もう片手で攻撃|横屏游玩：一只拇指移动，另一只攻击
Your players. Your kaiju legacy.|Tus jugadores. Tu legado kaiju.|Vos joueurs. Votre légende kaiju.|あなたのプレイヤー、あなたの怪獣伝説。|你的玩家，你的怪兽传奇。
Your trophies, medals, city belts, and records. A separate career for every player on this device.|Tus trofeos, medallas, cinturones y récords. Una carrera para cada jugador de este dispositivo.|Vos trophées, médailles, ceintures et records. Une carrière distincte par joueur sur cet appareil.|トロフィー、メダル、ベルト、記録を、この端末のプレイヤーごとに保存。|在此设备上为每位玩家分别保存奖杯、奖牌、城市腰带和记录。
Choose your player|Elige tu jugador|Choisissez votre joueur|プレイヤー選択|选择玩家
Choose player|Elegir jugador|Choisir un joueur|プレイヤーを選択|选择玩家
Career record|Registro de carrera|Bilan de carrière|戦績|生涯记录
Player name|Nombre del jugador|Nom du joueur|プレイヤー名|玩家名称
Save name|Guardar nombre|Enregistrer le nom|名前を保存|保存名称
Deleting this profile removes its saved career from this browser.|Eliminar este perfil borra su carrera guardada en este navegador.|Supprimer ce profil efface sa carrière de ce navigateur.|このプロフィールを削除すると、ブラウザー内の戦績も削除されます。|删除此档案将移除此浏览器中保存的生涯记录。
Delete profile|Eliminar perfil|Supprimer le profil|プロフィール削除|删除档案
Confirm delete profile|Confirmar eliminación|Confirmer la suppression|削除を確定|确认删除档案
Recent history|Historial reciente|Historique récent|最近の履歴|近期历史
Last 100 results|Últimos 100 resultados|100 derniers résultats|直近100件|最近100场结果
Results recorded since profiles were introduced. Earlier achievements, medals, belts, and high scores are preserved.|Resultados registrados desde la introducción de perfiles. Se conservan los logros, medallas, cinturones y récords anteriores.|Résultats enregistrés depuis l’ajout des profils. Les trophées, médailles, ceintures et records antérieurs sont conservés.|プロフィール導入後の結果を記録します。それ以前のトロフィー、メダル、ベルト、ハイスコアも保持されます。|记录档案功能推出后的比赛结果。此前的成就、奖牌、腰带和最高分仍会保留。
A new kaiju career|Una nueva carrera kaiju|Une nouvelle carrière kaiju|新たな怪獣のキャリア|新的怪兽生涯
Make your mark|Deja tu huella|Laissez votre empreinte|伝説を刻め|留下你的印记
Start fresh with your own achievements, history, high score, challenge medals, and championship belts.|Empieza de cero con tus propios logros, historial, récord, medallas y cinturones.|Repartez de zéro avec vos trophées, historique, record, médailles et ceintures.|自分だけのトロフィー、履歴、ハイスコア、メダル、王座ベルトで新しく始めよう。|从头开始，拥有自己的成就、历史、最高分、挑战奖牌和冠军腰带。
New player name|Nombre del nuevo jugador|Nom du nouveau joueur|新しいプレイヤー名|新玩家名称
Enter a player name|Escribe un nombre de jugador|Saisissez un nom de joueur|プレイヤー名を入力|输入玩家名称
Up to 24 characters|Hasta 24 caracteres|24 caractères maximum|最大24文字|最多24个字符
Saved locally|Guardado localmente|Enregistré localement|端末に保存|本地保存
Up to 8 players|Hasta 8 jugadores|8 joueurs maximum|最大8人|最多8位玩家
Saved in this browser on this device. No account required.|Guardado en este navegador y dispositivo. No necesitas cuenta.|Enregistré dans ce navigateur sur cet appareil. Aucun compte requis.|この端末のブラウザーに保存されます。アカウントは不要です。|保存在此设备的浏览器中，无需账号。
Active player|Jugador activo|Joueur actif|現在のプレイヤー|当前玩家
Your next legend|Tu próxima leyenda|Votre prochaine légende|次の伝説|你的下一段传奇
Local player|Jugador local|Joueur local|ローカルプレイヤー|本地玩家
Playing|Jugando|En jeu|プレイ中|游戏中
New player|Nuevo jugador|Nouveau joueur|新しいプレイヤー|新玩家
Fresh career|Carrera nueva|Nouvelle carrière|新しいキャリア|全新生涯
Career|Carrera|Carrière|戦績|生涯
Player|Jugador|Joueur|プレイヤー|玩家
Active player · Your local legacy|Jugador activo · Tu legado local|Joueur actif · Votre légende locale|現在のプレイヤー · あなたの記録|当前玩家 · 你的本地传奇
Local player · Career preview|Jugador local · Vista de carrera|Joueur local · Aperçu de carrière|ローカルプレイヤー · 戦績プレビュー|本地玩家 · 生涯预览
Local storage is unavailable. This career lasts for this session; profile changes are disabled.|El almacenamiento local no está disponible. La carrera dura esta sesión; no se pueden modificar perfiles.|Le stockage local est indisponible. La carrière dure cette session ; les profils ne peuvent pas être modifiés.|保存先を利用できません。戦績は今回のみ有効で、プロフィールを変更できません。|本地存储不可用。生涯仅在本次游戏中保留，无法修改档案。
Each player keeps a separate career. Switching players reloads the game.|Cada jugador tiene su propia carrera. Cambiar de jugador recarga el juego.|Chaque joueur a sa carrière. Changer de joueur recharge le jeu.|プレイヤーごとに戦績を保存します。切り替えるとゲームを再読み込みします。|每位玩家拥有独立生涯。切换玩家将重新加载游戏。
Finish or quit your current run to switch players. You can still browse careers.|Termina o abandona la partida para cambiar de jugador. Puedes ver las carreras.|Terminez ou quittez la partie pour changer de joueur. Vous pouvez consulter les carrières.|プレイヤーの切り替えはプレイ終了後にできます。戦績は閲覧できます。|结束或退出当前游戏后才能切换玩家。仍可浏览生涯。
Trophies|Trofeos|Trophées|トロフィー|奖杯
Challenge medals|Medallas de desafíos|Médailles de défis|チャレンジメダル|挑战奖牌
City belts|Cinturones urbanos|Ceintures des villes|都市ベルト|城市腰带
Recorded runs|Partidas registradas|Parties enregistrées|記録済みプレイ数|已记录场次
Wins / losses|Victorias / derrotas|Victoires / défaites|勝利 / 敗北|胜利 / 失败
Active play|Tiempo de juego|Temps de jeu|プレイ時間|游玩时间
Won|Victoria|Victoire|勝利|获胜
Lost|Derrota|Défaite|敗北|落败
Left|Abandonada|Abandonnée|途中終了|已退出
Interrupted|Interrumpida|Interrompue|中断|已中断
View career →|Ver carrera →|Voir la carrière →|戦績を見る →|查看生涯 →
Create & play|Crear y jugar|Créer et jouer|作成してプレイ|创建并游玩
Continue as player|Continuar como jugador|Continuer avec ce joueur|このプレイヤーで続行|继续使用此玩家
Play as player|Jugar con este jugador|Jouer avec ce joueur|このプレイヤーでプレイ|使用此玩家游玩
No recorded results yet. Play Havoc, a title match, a challenge, or another mode to start this player’s history.|Aún no hay resultados. Juega para empezar el historial de este jugador.|Aucun résultat. Lancez un mode de jeu pour commencer l’historique de ce joueur.|まだ記録がありません。いずれかのモードをプレイして履歴を作成しましょう。|暂无结果。游玩任意模式即可开始记录此玩家的历史。
Player name saved.|Nombre guardado.|Nom enregistré.|名前を保存しました。|玩家名称已保存。
Profile and its career deleted.|Perfil y carrera eliminados.|Profil et carrière supprimés.|プロフィールと戦績を削除しました。|档案及其生涯记录已删除。
Deleting removes this player’s saved career. Press CONFIRM DELETE PROFILE to continue.|Eliminar borra la carrera de este jugador. Pulsa CONFIRMAR ELIMINACIÓN para continuar.|Cette action efface la carrière du joueur. Appuyez sur CONFIRMER LA SUPPRESSION pour continuer.|削除すると戦績も失われます。「削除を確定」を押して続行してください。|删除将移除此玩家的生涯记录。点击“确认删除档案”以继续。
Enter a player name.|Escribe un nombre de jugador.|Saisissez un nom de joueur.|プレイヤー名を入力してください。|请输入玩家名称。
Up to eight local profiles can be saved.|Puedes guardar hasta ocho perfiles locales.|Vous pouvez enregistrer huit profils locaux maximum.|保存できるローカルプロフィールは8人までです。|最多可保存八个本地档案。
Choose a different player name.|Elige otro nombre de jugador.|Choisissez un autre nom de joueur.|別のプレイヤー名を選んでください。|请选择其他玩家名称。
Could not create a unique player.|No se pudo crear un jugador único.|Impossible de créer un joueur unique.|プレイヤーを作成できませんでした。|无法创建唯一的玩家档案。
Switch to another player before deleting this profile.|Cambia a otro jugador antes de eliminar este perfil.|Changez de joueur avant de supprimer ce profil.|別のプレイヤーに切り替えてから削除してください。|删除此档案前请先切换到其他玩家。
Player no longer exists.|El jugador ya no existe.|Ce joueur n’existe plus.|このプレイヤーは存在しません。|此玩家已不存在。
Finish your run before creating a player.|Termina la partida antes de crear un jugador.|Terminez la partie avant de créer un joueur.|プレイを終了してから作成してください。|请先结束当前游戏，再创建玩家。
Finish your run and ensure local storage is available before switching players.|Termina la partida y comprueba el almacenamiento antes de cambiar de jugador.|Terminez la partie et vérifiez le stockage avant de changer de joueur.|プレイを終了し、保存先を確認してから切り替えてください。|请先结束游戏并确保本地存储可用，再切换玩家。
Progress could not be saved. Free browser storage before switching players.|No se pudo guardar. Libera espacio antes de cambiar de jugador.|Enregistrement impossible. Libérez de l’espace avant de changer de joueur.|保存できませんでした。空き容量を確保してから切り替えてください。|无法保存进度。请释放浏览器存储空间后再切换玩家。
Guest|Invitado|Invité|ゲスト|访客
Local 2P Wrestling|Lucha local de 2J|Catch local à 2|ローカル2人プロレス|本地双人摔跤
Local 2P Brawl|Pelea local de 2J|Bagarre locale à 2|ローカル2人乱闘|本地双人乱斗
City Challenge|Desafío urbano|Défi urbain|シティチャレンジ|城市挑战
Score|Puntuación|Score|スコア|得分
Falls|Caídas|Tombés|フォール|局数
No medal|Sin medalla|Sans médaille|メダルなし|无奖牌
Tokyo|Tokio|Tokyo|東京|东京
Chicago|Chicago|Chicago|シカゴ|芝加哥
Washington DC|Washington D. C.|Washington D.C.|ワシントンDC|华盛顿特区
New York City|Nueva York|New York|ニューヨーク|纽约
New York|Nueva York|New York|ニューヨーク|纽约
Seattle|Seattle|Seattle|シアトル|西雅图
Winter Chicago|Chicago invernal|Chicago en hiver|冬のシカゴ|冬日芝加哥
Winter|Invierno|Hiver|冬|冬季
Holiday stage|Escenario navideño|Scène de Noël|ホリデーステージ|节日舞台
San Francisco|San Francisco|San Francisco|サンフランシスコ|旧金山
DC|DC|DC|DC|华盛顿
NYC|NYC|NYC|NYC|纽约
SF|SF|SF|SF|旧金山
Move forward|Avanzar|Avancer|前進|前进
Move back|Retroceder|Reculer|後退|后退
Move left|Mover a la izquierda|Aller à gauche|左へ移動|向左移动
Move right|Mover a la derecha|Aller à droite|右へ移動|向右移动
Power 1|Poder 1|Pouvoir 1|パワー1|技能 1
Power 2|Poder 2|Pouvoir 2|パワー2|技能 2
Power 3|Poder 3|Pouvoir 3|パワー3|技能 3
Movement|Movimiento|Déplacement|移動|移动
Combat|Combate|Combat|戦闘|战斗
Duel|Duelo|Duel|決闘|对决
System|Sistema|Système|システム|系统
Primary|Principal|Principale|メイン|主要
Alternate|Alternativa|Secondaire|サブ|备用
Setup|Configuración|Réglages|設定|设置
Keyboard & mouse|Teclado y ratón|Clavier et souris|キーボードとマウス|键盘和鼠标
Gamepad|Mando|Manette|ゲームパッド|手柄
Touch|Táctil|Tactile|タッチ|触屏
Touch controls|Controles táctiles|Commandes tactiles|タッチ操作|触屏操作
Xbox controller|Mando de Xbox|Manette Xbox|Xbox コントローラー|Xbox 手柄
PlayStation controller|Mando de PlayStation|Manette PlayStation|PlayStation コントローラー|PlayStation 手柄
Switch Pro controller|Mando Pro de Switch|Manette Pro Switch|Switch Pro コントローラー|Switch Pro 手柄
Detected|Detectado|Détecté|検出|已检测
Reset to defaults|Restablecer valores|Réinitialiser|初期設定に戻す|恢复默认
Done|Listo|Terminé|完了|完成
Rebind|Reasignar|Réassigner|割り当て変更|重新绑定
Unbound|Sin asignar|Non assigné|未割り当て|未绑定
Fixed|Fijo|Fixe|固定|固定
No controller connected|Ningún mando conectado|Aucune manette connectée|コントローラー未接続|未连接手柄
Showing Xbox layout|Mostrando diseño de Xbox|Disposition Xbox affichée|Xbox 配置を表示中|显示 Xbox 布局
Click a slot, then press a key or mouse button|Haz clic en una casilla y pulsa una tecla o botón del ratón|Cliquez sur un emplacement, puis appuyez sur une touche ou un bouton de souris|枠をクリックして、キーかマウスボタンを押してください|点击一个栏位，然后按下按键或鼠标按钮
Select a slot, then press a button|Elige una casilla y pulsa un botón|Choisissez un emplacement, puis appuyez sur un bouton|枠を選んでボタンを押してください|选择一个栏位，然后按下按钮
Press a key or mouse button|Pulsa una tecla o botón del ratón|Appuyez sur une touche ou un bouton de souris|キーかマウスボタンを押してください|按下按键或鼠标按钮
Press a button on your controller|Pulsa un botón del mando|Appuyez sur un bouton de la manette|コントローラーのボタンを押してください|按下手柄上的按钮
Connect a controller and press a button|Conecta un mando y pulsa un botón|Connectez une manette et appuyez sur un bouton|コントローラーを接続してボタンを押してください|连接手柄并按下按钮
Esc cancel|Esc cancelar|Échap annuler|Esc キャンセル|Esc 取消
Backspace clear|Retroceso borrar|Retour arrière effacer|Backspace 解除|退格键 清除
Back / Backspace clear|Back / Retroceso borrar|Back / Retour arrière effacer|Back / Backspace 解除|Back / 退格键 清除
Start / Esc cancel|Start / Esc cancelar|Start / Échap annuler|Start / Esc キャンセル|Start / Esc 取消
That key cannot be bound|Esa tecla no se puede asignar|Cette touche ne peut pas être assignée|このキーは割り当てできません|无法绑定该按键
Press again to reset all to defaults|Pulsa de nuevo para restablecer todo|Appuyez à nouveau pour tout réinitialiser|もう一度押すとすべて初期設定に戻ります|再按一次恢复全部默认
Keyboard & mouse reset to defaults|Teclado y ratón restablecidos|Clavier et souris réinitialisés|キーボードとマウスを初期設定に戻しました|键盘和鼠标已恢复默认
Gamepad reset to defaults|Mando restablecido|Manette réinitialisée|ゲームパッドを初期設定に戻しました|手柄已恢复默认
No input|Sin entrada|Aucune saisie|入力なし|无输入
Rebind cancelled|Reasignación cancelada|Réassignation annulée|割り当て変更を中止|已取消重新绑定
Title Match and online matches keep their own move sets.|El Combate por el Título y las partidas en línea usan sus propios controles.|Le Match pour le titre et les matchs en ligne gardent leurs propres commandes.|タイトルマッチとオンライン対戦は専用の操作を使います。|冠军赛和在线对战使用各自的操作。
Remap in setup|Reasigna en la configuración|Réassignez dans les réglages|設定で変更|在设置中更改
Customize controls|Personalizar controles|Personnaliser les commandes|操作をカスタマイズ|自定义操作
Drag|Arrastrar|Glisser|ドラッグ|拖动
Touch screen|Pantalla táctil|Écran tactile|タッチスクリーン|触摸屏
For phones and tablets|Para móviles y tabletas|Pour téléphones et tablettes|スマホ・タブレット用|适用于手机和平板
Tap a setting to change it|Toca un ajuste para cambiarlo|Touchez un réglage pour le modifier|設定をタップして変更|点击设置进行更改
The picture shows your layout|La imagen muestra tu disposición|L’image montre votre disposition|図があなたの配置です|图中显示你的布局
Touch layout|Disposición táctil|Disposition tactile|タッチ配置|触屏布局
How to play on touch|Cómo jugar en táctil|Jouer en tactile|タッチでの遊び方|触屏玩法
Layout|Disposición|Disposition|配置|布局
Button size|Tamaño de botones|Taille des boutons|ボタンサイズ|按钮大小
Joystick|Joystick|Joystick|スティック|摇杆
Run button|Botón de correr|Bouton de course|ダッシュボタン|奔跑按钮
Look sensitivity|Sensibilidad de cámara|Sensibilité de la vue|視点感度|视角灵敏度
Right-handed|Diestro|Droitier|右利き|右手
Left-handed|Zurdo|Gaucher|左利き|左手
Small|Pequeño|Petit|小|小
Large|Grande|Grand|大|大
Floating|Flotante|Flottant|フローティング|浮动
Toggle|Alternar|Bascule|切り替え|切换
Normal|Normal|Normale|標準|标准
Max|Máx.|Max|最大|最大
Fixed stick|Joystick fijo|Joystick fixe|固定スティック|固定摇杆
Floating stick|Joystick flotante|Joystick flottant|フローティングスティック|浮动摇杆
Drag anywhere|Arrastra en cualquier sitio|Glissez n’importe où|どこでもドラッグ|任意位置拖动
Hold run|Mantén correr|Maintenir course|ダッシュ長押し|按住奔跑
Tap run|Toca correr|Touchez course|ダッシュをタップ|点击奔跑
Hold smash|Mantén aplastar|Maintenir écraser|破壊を長押し|按住粉碎
Power arc|Arco de poderes|Arc des pouvoirs|パワーアーク|技能弧
Top of the arc|Arriba del arco|Haut de l’arc|アークの一番上|技能弧顶部
II button|Botón II|Bouton II|II ボタン|II 按钮
Title Match adds GRAB, BLOCK, TAUNT and LOCK buttons.|El Combate por el Título añade los botones Agarrar, Bloquear, Provocar y Fijar.|Le Match pour le titre ajoute les boutons Saisir, Bloquer, Provoquer et Verrouiller.|タイトルマッチでは、つかむ・ガード・挑発・ロックオンのボタンが加わります。|冠军赛增加擒抱、防御、挑衅和锁定按钮。
Touch layout reset to defaults|Disposición táctil restablecida|Disposition tactile réinitialisée|タッチ配置を初期設定に戻しました|触屏布局已恢复默认
Change the layout in setup|Cambia la disposición en la configuración|Modifiez la disposition dans les réglages|設定で配置を変更|在设置中更改布局
Drag to look|Arrastra para mirar|Glissez pour regarder|ドラッグで視点|拖动查看
Hold to run|Mantén para correr|Maintenez pour courir|長押しでダッシュ|按住奔跑
Tap to run|Toca para correr|Touchez pour courir|タップでダッシュ|点击奔跑
Touch anywhere here|Toca en cualquier sitio aquí|Touchez n’importe où ici|ここならどこでもタッチ|触摸此区域任意位置
The stick follows|El joystick te sigue|Le joystick suit|スティックが追従|摇杆会跟随
Drag anywhere to look|Arrastra en cualquier sitio para mirar|Glissez n’importe où pour regarder|どこでもドラッグで視点移動|任意位置拖动以查看
Tap to toggle|Toca para alternar|Touchez pour basculer|タップで切り替え|点击切换
Settings|Ajustes|Paramètres|設定|设置
Audio|Audio|Audio|オーディオ|音频
Display|Pantalla|Affichage|画面|显示
Accessibility|Accesibilidad|Accessibilité|アクセシビリティ|辅助功能
Master volume|Volumen general|Volume général|全体音量|主音量
Music|Música|Musique|音楽|音乐
Sound effects|Efectos de sonido|Effets sonores|効果音|音效
Commentary volume|Volumen de los comentarios|Volume des commentaires|実況の音量|解说音量
Commentary|Comentarios|Commentaires|実況|解说
Field of view|Campo de visión|Champ de vision|視野角|视野
Kaiju Cam|Kaiju Cam|Kaiju Cam|怪獣カム|怪兽镜头
Records each Havoc run: its highlights play behind the result screen, and WATCH REPLAY opens the whole run from any camera. Uses memory while you play; turn it off on a slow computer.|Graba cada partida de Caos: sus mejores momentos se ven tras la pantalla de resultados y VER REPETICIÓN abre la partida entera desde cualquier cámara. Usa memoria mientras juegas; desactívalo en un ordenador lento.|Enregistre chaque partie de Chaos : ses temps forts passent derrière l’écran de résultats et VOIR LE REPLAY ouvre toute la partie depuis n’importe quelle caméra. Utilise de la mémoire pendant le jeu ; désactivez-le sur un ordinateur lent.|大暴れモードのプレイを毎回録画します。リザルト画面の背後でハイライトが流れ、「リプレイを見る」で全編を好きなカメラで見られます。プレイ中にメモリを使うので、遅いパソコンではオフにしてください。|录制每一局浩劫模式：结算画面背后播放精彩片段，“观看回放”可从任意镜头重看整局。游戏时会占用内存；电脑较慢时请关闭。
Watch Replay|Ver repetición|Voir le replay|リプレイを見る|观看回放
Highlights|Mejores momentos|Temps forts|ハイライト|精彩片段
Replay|Repetición|Replay|リプレイ|回放
Director|Director|Réalisateur|ディレクター|导演
Orbit|Órbita|Orbite|オービット|环绕
Free Cam|Cámara libre|Caméra libre|フリーカメラ|自由镜头
Chase|Persecución|Poursuite|追跡|追随
Kaiju Eyes|Ojos del kaiju|Yeux du kaiju|怪獣の目|怪兽之眼
Rewinding…|Rebobinando…|Rembobinage…|巻き戻し中…|倒带中…
Slow motion|Cámara lenta|Ralenti|スローモーション|慢动作
Moments|Momentos|Moments|名場面|个瞬间
Hide|Ocultar|Masquer|隠す|隐藏
Final Stand|Última batalla|Dernier combat|最後の抵抗|最后一战
SPACE play · ←/→ seek · [ ] highlights · 1-5 cameras · drag orbit · WASD QE fly (free cam) · H hide|ESPACIO reproducir · ←/→ buscar · [ ] momentos · 1-5 cámaras · arrastrar órbita · WASD QE volar (cámara libre) · H ocultar|ESPACE lecture · ←/→ avancer · [ ] temps forts · 1-5 caméras · glisser orbite · WASD QE voler (caméra libre) · H masquer|SPACE 再生 · ←/→ 移動 · [ ] ハイライト · 1-5 カメラ · ドラッグで回転 · WASD QE 飛行（フリーカメラ）· H 隠す|空格 播放 · ←/→ 快进/快退 · [ ] 精彩片段 · 1-5 镜头 · 拖动环绕 · WASD QE 飞行（自由镜头）· H 隐藏
Camera view|Vista de cámara|Vue de la caméra|カメラ視点|镜头视角
Third Person|Tercera persona|Troisième personne|三人称視点|第三人称
View|Vista|Vue|視点|视角
Havoc from behind the kaiju, or through its eyes. V (L3 on a gamepad) switches during a run; so does the mouse wheel past the nearest distance.|Caos desde detrás del kaiju o a través de sus ojos. V (L3 en un mando) cambia durante la partida; también la rueda del ratón más allá de la distancia más cercana.|Chaos derrière le kaiju ou à travers ses yeux. V (L3 sur une manette) bascule en cours de partie ; la molette aussi, au-delà de la distance la plus proche.|大暴れモードを怪獣の後ろから、またはその目で。プレイ中は V（ゲームパッドは L3）で切り替え。最も近い距離からさらにマウスホイールを回しても切り替わります。|浩劫模式中从怪兽身后或透过它的双眼观看。游戏中按 V（手柄为 L3）切换；鼠标滚轮越过最近距离时也会切换。
Camera distance|Distancia de cámara|Distance de la caméra|カメラ距離|镜头距离
Near|Cerca|Proche|近い|近
Far|Lejos|Loin|遠い|远
Camera shake|Vibración de cámara|Tremblement de caméra|画面の揺れ|镜头震动
HUD size|Tamaño del HUD|Taille de l’interface|HUD のサイズ|界面大小
Mouse sensitivity|Sensibilidad del ratón|Sensibilité de la souris|マウス感度|鼠标灵敏度
Gamepad look speed|Velocidad de cámara del mando|Vitesse de vue à la manette|ゲームパッドの視点速度|手柄视角速度
Invert look up / down|Invertir eje vertical|Inverser haut / bas|上下の視点を反転|反转上下视角
Controller vibration|Vibración del mando|Vibration de la manette|コントローラーの振動|手柄震动
Reduce flashing|Reducir destellos|Réduire les flashs|点滅を抑える|减少闪光
Open|Abrir|Ouvrir|開く|打开
Default|Predeterminado|Par défaut|初期値|默认
Reset tab|Restablecer pestaña|Réinitialiser l’onglet|このタブを初期化|重置此页
↑↓ select|↑↓ elegir|↑↓ choisir|↑↓ 選択|↑↓ 选择
←→ adjust|←→ ajustar|←→ régler|←→ 調整|←→ 调整
Changes apply right away|Los cambios se aplican al instante|Les changements s’appliquent aussitôt|変更はすぐに反映されます|更改立即生效
Press again to reload|Pulsa de nuevo para recargar|Appuyez à nouveau pour recharger|もう一度押すと再読み込み|再按一次重新加载
Press again to reset this tab|Pulsa de nuevo para restablecer esta pestaña|Appuyez à nouveau pour réinitialiser l’onglet|もう一度押すとこのタブを初期化|再按一次重置此页
Less|Menos|Moins|下げる|减少
More|Más|Plus|上げる|增加
Overall loudness of the game.|Volumen general del juego.|Volume global du jeu.|ゲーム全体の音量です。|游戏的整体音量。
Score and city music, including the festival stages.|Música del juego y de la ciudad, incluidos los escenarios del festival.|Musique du jeu et de la ville, scènes du festival comprises.|BGM と街の音楽（フェスのステージを含む）。|配乐与城市音乐，包括音乐节舞台。
Roars, powers, explosions, collapsing buildings, the crowd and menu sounds.|Rugidos, poderes, explosiones, derrumbes, el público y los sonidos del menú.|Rugissements, pouvoirs, explosions, effondrements, la foule et les sons des menus.|咆哮、パワー、爆発、建物の崩壊、観客、メニュー音。|咆哮、技能、爆炸、建筑倒塌、观众和菜单音效。
The announcers in the Title Match broadcast booth.|Los comentaristas de la cabina del Combate por el Título.|Les commentateurs de la cabine du Match pour le titre.|タイトルマッチの実況席のアナウンサー。|冠军赛解说席的解说员。
Voiced commentary in matches. Captions still show when it is off.|Comentarios con voz en los combates. Los subtítulos siguen visibles si se desactivan.|Commentaires vocaux en match. Les sous-titres restent affichés s’ils sont désactivés.|試合中の音声実況。オフでも字幕は表示されます。|比赛中的语音解说。关闭后仍显示字幕。
How wide the chase camera sees. Wider shows more of the city; narrower makes the kaiju look bigger.|Amplitud de la cámara. Más amplio muestra más ciudad; más estrecho hace al kaiju más grande.|Largeur de vue de la caméra. Plus large montre plus de ville ; plus étroit grandit le kaiju.|カメラの見える範囲。広いと街がよく見え、狭いと怪獣が大きく見えます。|追踪镜头的视野宽度。越宽看到的城市越多，越窄怪兽越显得巨大。
How close the chase camera follows in Havoc. Nearer makes the kaiju tower over the street; Far looks down on the city from high behind. The mouse wheel changes it during a run.|Lo cerca que sigue la cámara en Caos. Más cerca, el kaiju se alza sobre la calle; Lejos mira la ciudad desde lo alto. La rueda del ratón la cambia durante la partida.|Distance de la caméra en mode Chaos. Plus proche, le kaiju domine la rue ; Loin regarde la ville de haut. La molette de la souris la change en cours de partie.|大暴れモードで追跡カメラが近づく距離。近いほど怪獣が街にそびえ立ち、「遠い」は高い位置から街を見下ろします。プレイ中はマウスホイールで切り替えられます。|浩劫模式中追踪镜头的远近。越近怪兽越显得高耸于街道之上；“远”则从高处俯瞰城市。游戏中可用鼠标滚轮切换。
Camera shake from stomps, powers and blasts.|Vibración de cámara por pisotones, poderes y explosiones.|Tremblement de caméra des piétinements, pouvoirs et explosions.|踏みつけ・パワー・爆発による画面の揺れ。|踩踏、技能和爆炸造成的镜头震动。
Size of the health, rage, score and powers display.|Tamaño de la salud, la furia, la puntuación y los poderes.|Taille de la santé, de la rage, du score et des pouvoirs.|体力・怒り・スコア・パワー表示の大きさ。|生命、怒气、分数和技能显示的大小。
Shadows, bloom, particles and texture detail. Changing it reloads the game.|Sombras, resplandor, partículas y texturas. Al cambiarlo se recarga el juego.|Ombres, halo, particules et textures. Le changer recharge le jeu.|影・ブルーム・パーティクル・テクスチャの品質。変更すると再読み込みします。|阴影、泛光、粒子和纹理细节。更改后会重新加载游戏。
How far the camera turns for a mouse movement.|Cuánto gira la cámara al mover el ratón.|Rotation de la caméra pour un mouvement de souris.|マウスを動かしたときのカメラの回転量。|移动鼠标时镜头的转动幅度。
How fast the right stick turns the camera.|Rapidez con la que el stick derecho gira la cámara.|Vitesse de rotation de la caméra au stick droit.|右スティックでのカメラの回転速度。|右摇杆转动镜头的速度。
Push up to look down, for mouse, right stick and touch.|Empuja hacia arriba para mirar abajo, con ratón, stick derecho y táctil.|Poussez vers le haut pour regarder en bas, à la souris, au stick et au tactile.|上に動かすと下を向きます（マウス・右スティック・タッチ）。|向上推动则向下看，适用于鼠标、右摇杆和触屏。
Rumble on big hits, stomps and collapses.|Vibración en grandes golpes, pisotones y derrumbes.|Vibration lors des gros coups, piétinements et effondrements.|大きな攻撃・踏みつけ・崩壊で振動します。|重击、踩踏和倒塌时震动。
Remap keys, mouse and gamepad buttons, or set up the touch layout.|Reasigna teclas, ratón y botones del mando, o ajusta la disposición táctil.|Réassignez touches, souris et manette, ou réglez la disposition tactile.|キー・マウス・ゲームパッドの割り当てやタッチ配置を変更します。|重新设置按键、鼠标和手柄按钮，或调整触屏布局。
Dims bloom glare, the ultimate’s burst and the red damage flash.|Atenúa el resplandor, el estallido de la definitiva y el destello rojo de daño.|Atténue le halo, l’éclat de l’ultime et le flash rouge des dégâts.|ブルームのまぶしさ、アルティメットの閃光、被ダメージの赤い点滅を抑えます。|减弱泛光、终极技能的爆闪和受伤红闪。
Keep attacking without holding the button: tap SMASH once to start, again to stop.|Ataca sin mantener el botón: toca SMASH para empezar y otra vez para parar.|Attaquez sans maintenir : touchez SMASH pour commencer, à nouveau pour arrêter.|ボタンを押し続けずに攻撃：SMASH を1回押すと開始、もう1回で停止。|无需按住即可持续攻击：点一次 SMASH 开始，再点一次停止。
Hit pause|Pausa de impacto|Pause d’impact|ヒットストップ|打击停顿
A split-second freeze as a heavy blow lands. Turn it off for unbroken motion.|Una breve congelación cuando conecta un golpe fuerte. Desactívala para un movimiento continuo.|Un bref arrêt sur image quand un coup lourd porte. Désactivez-le pour un mouvement continu.|強い一撃が当たった瞬間、一瞬だけ画面が止まります。オフにすると動きが途切れません。|重击命中时画面会短暂定格。关闭后动作不再停顿。
Menus and on-screen text. Audio remains in English.|Menús y texto en pantalla. El audio permanece en inglés.|Menus et textes à l’écran. L’audio reste en anglais.|メニューと画面上の文字。音声は英語のままです。|菜单和屏幕文字。语音仍为英语。
DESTRUCTION TEST RANGE|CAMPO DE PRUEBAS DE DESTRUCCIÓN|TERRAIN D’ESSAI DE DESTRUCTION|破壊テスト|破坏测试场
Twenty towers far apart and no army: a place to try the destruction. Opening it reloads the game; open it again here to leave.|Veinte torres separadas y ningún ejército: un lugar para probar la destrucción. Al abrirlo se recarga el juego; ábrelo aquí otra vez para salir.|Vingt tours espacées et aucune armée : un endroit pour essayer la destruction. L’ouvrir recharge le jeu ; ouvrez-le ici à nouveau pour en sortir.|軍隊のいない場所に20のビル。破壊を試せます。開くとゲームを再読み込みします。もう一度ここで開くと戻ります。|二十座高楼，没有军队：用来测试破坏。打开会重新加载游戏；在此再次打开即可离开。
GAMEPLAY|JUEGO|JEU|ゲームプレイ|玩法
MINI KAIJU|KAIJU MINI|MINI-KAIJU|ミニ怪獣|迷你怪兽
Havoc as a kaiju one sixth the size that does one sixth of the damage. Its health stays the same. Walk into a building to climb it. Challenges, matches and online play are not affected.|Havoc con un kaiju de un sexto de su tamaño que hace un sexto del daño. Su salud no cambia. Camina contra un edificio para treparlo. No afecta a los desafíos, los combates ni el juego en línea.|Havoc avec un kaiju six fois plus petit qui inflige un sixième des dégâts. Sa santé ne change pas. Avancez contre un immeuble pour l'escalader. Les défis, les combats et le jeu en ligne ne sont pas concernés.|大きさも攻撃力も6分の1の怪獣でHavocを遊びます。体力は変わりません。ビルに向かって歩くと登ります。チャレンジ、対戦、オンラインには影響しません。|以六分之一的体型和六分之一的伤害进行 Havoc。生命值不变。走向建筑即可攀爬。不影响挑战、对战和在线游戏。
`;
export default rows;
