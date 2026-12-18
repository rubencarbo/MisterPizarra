/**
 * Contenido de la biblioteca inicial en catalán, por clave de ejercicio o
 * de táctica. Los textos originales en castellano están en predefined.ts y
 * tacticTemplates.ts; localize.ts elige el idioma.
 */
export interface ExerciseText {
  name: string; description: string; objectives: string; players: string; space: string; material: string;
  organization: string; development: string; rules?: string; coachingPoints: string; easier: string; harder: string;
}

export const CA_EXERCISES: Record<string, ExerciseText> = {
  "rondo-4c1": {
    name: "Rondo 4 contra 1",
    description: "Quatre jugadors, un a cada costat d’un quadrat, es passen la pilota mentre un defensor al centre intenta interceptar-la.",
    objectives: "Passada i control a un o dos tocs, perfil per rebre i lectura de la línia de passada lliure. El defensor treballa la pressió al posseïdor.",
    players: "5 per rondo (4 + 1); se’n poden muntar diversos alhora",
    space: "Quadrat de 10 × 10 m",
    material: "4 cons i una pilota per rondo (i pilotes de recanvi)",
    organization: "Quadrat marcat amb quatre cons. Un atacant a cada costat, que es pot moure pel seu costat però no entrar-hi. El defensor comença al centre.",
    development: "Els atacants es passen la pilota com a màxim a dos tocs. El defensor pressiona el posseïdor i, amb la seva cursa, tapa una passada: la pilota ha d’anar al company de l’altre costat. Si el defensor toca la pilota o aquesta surt del quadrat, canvia el paper amb qui l’ha perduda. Sèries de 2-3 minuts.",
    rules: "Màxim dos tocs. Els atacants no entren al quadrat. Pilota fora o tocada pel defensor: canvi.",
    coachingPoints: "Moure’s pel costat perquè el posseïdor tingui sempre una línia de passada lliure (no quedar-se darrere del defensor). Rebre perfilat, amb el peu més allunyat del defensor, per jugar a l’altre costat. Passada rasa i tensa al peu bo del company. El defensor pressiona tancant una línia de passada, no va directe a la pilota.",
    easier: "Quadrat de 12 × 12 m, tocs lliures o un objectiu de 10 passades seguides.",
    harder: "Un sol toc, quadrat de 8 × 8 m o passar a 5 contra 2.",
  },
  "pared-finalizacion": {
    name: "Paret i finalització",
    description: "El jugador condueix, combina amb un company situat a la frontal (paret), rep la devolució a l’esquena del maniquí i xuta a porteria.",
    objectives: "Combinació de paret (1-2), desmarcatge de ruptura després de passar i finalització a la primera.",
    players: "6-12 jugadors i un porter",
    space: "Últim terç del camp, des d’uns 30 m fins a la porteria",
    material: "Porteria, pilotes, 1 maniquí (o una pica) i cons per a la sortida",
    organization: "Filera d’atacants amb pilota a uns 30 m de la porteria. Un jugador fa de paret a la frontal de l’àrea, un maniquí fa de defensor i un porter defensa la porteria.",
    development: "El primer de la filera condueix uns metres i passa a la paret. Sense aturar-se, ataca l’espai per darrere del maniquí. La paret torna de primeres a l’espai i l’atacant xuta al primer toc. Rotació: qui xuta passa a fer de paret i la paret torna a la filera. Canviar la paret de costat a mig exercici.",
    rules: "La paret juga a un toc. El xut, abans d’arribar a l’àrea petita.",
    coachingPoints: "Passada tensa al peu de la paret i sortida immediata (passar i moure’s). Canvi de ritme en el desmarcatge, per l’esquena del defensor. La devolució, per davant de l’atacant, perquè no hagi de frenar. Xut col·locat, millor al pal llarg, amb el cos damunt de la pilota.",
    easier: "Permetre un control abans del xut o treure el maniquí.",
    harder: "Un defensor actiu en lloc del maniquí, límit de temps des de la sortida o xut amb la cama menys hàbil.",
  },
  "2c1-portero": {
    name: "2 contra 1 amb porter",
    description: "Dos atacants contra un defensor i el porter. El posseïdor fixa el defensor i decideix: passada al company lliure o continuar i xutar.",
    objectives: "Aprofitar la superioritat: conduir cap al defensor per fixar-lo, passar en el moment just i finalitzar. El defensor aprèn a temporitzar.",
    players: "6-12 jugadors, un defensor i un porter",
    space: "Últim terç del camp, uns 35 × 40 m",
    material: "Porteria, pilotes i cons per a les dues fileres",
    organization: "Dues fileres d’atacants a uns 30 m de la porteria, separades 15-18 m. El primer d’una filera té la pilota. El defensor espera a la frontal i el porter, a la porteria.",
    development: "L’atacant amb pilota condueix cap al defensor mentre el seu company avança pel seu carril. Si el defensor surt a buscar el posseïdor, passada al company lliure, que xuta. Si el defensor es queda amb el company, el posseïdor continua i xuta. Qui no xuta va sempre al rebuig. Surt la parella següent; el defensor canvia cada 4-5 atacs.",
    rules: "Màxim 8 segons per atac. Si el defensor recupera la pilota, s’acaba la jugada.",
    coachingPoints: "Conduir cap al defensor, no cap a la banda: si no se’l fixa, el 2 contra 1 es perd. Passar quan el defensor es compromet, ni abans ni després. El company, obert i a l’altura de la pilota, per rebre de cara. Passada a l’espai, per davant del receptor. Anar sempre al rebuig.",
    easier: "Defensor passiu o que surt des de més lluny; sense límit de temps.",
    harder: "Un segon defensor que surt amb retard des de la línia de sortida (2 contra 1 + 1), menys espai o 6 segons per atac.",
  },
};

export const CA_TACTICS: Record<string, { summary: string; points: string[] }> = {
  "salida-de-tres": {
    summary: "Davant d’una pressió amb dos davanters, el pivot baixa entre els centrals per sortir amb tres. El central lliure porta la pilota al lateral; quan el migcampista rival salta a buscar-lo, l’interior rep a la seva esquena i llança l’extrem.",
    points: [
      "El pivot s’incrusta entre els centrals: tres contra els dos davanters rivals, sempre hi ha un central lliure.",
      "Laterals alts i oberts: estiren el rival i donen una passada segura per fora.",
      "Quan el migcampista rival salta a buscar el lateral, l’interior apareix a la seva esquena i l’extrem ataca l’espai.",
    ],
  },
  "desdoblamiento-centro": {
    summary: "L’extrem rep obert i condueix cap a dins per arrossegar el seu marcador. El lateral desdobla per fora, rep a l’esquena i centra amb tres companys atacant l’àrea.",
    points: [
      "L’extrem condueix cap a dins: fixa el lateral rival i allibera la banda.",
      "El lateral desdobla per fora a tota velocitat i rep la passada per davant, sense frenar.",
      "Tres arribades a l’àrea: primer pal, segon pal i punt de penal.",
    ],
  },
  "basculacion-442": {
    summary: "Amb la pilota en una banda, tot el bloc es desplaça cap a aquell costat i deixa lliure el costat contrari. Quan el rival canvia el joc, el bloc es mou mentre viatja la pilota per arribar-hi a temps.",
    points: [
      "El bloc es mou junt: distàncies curtes entre jugadors i entre línies (8-10 m).",
      "Pressiona el més proper a la pilota; els altres tanquen per dins i el costat contrari queda lliure.",
      "Si el rival canvia de banda, es bascula alhora que viatja la pilota, no després.",
    ],
  },
};
