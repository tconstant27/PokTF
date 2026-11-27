/**
 * Questionnaire de personnalité (à la Pokémon Donjon Mystère).
 * Chaque réponse donne des points à une ou plusieurs personnalités ; celle qui a le
 * plus de points détermine le Pokémon de départ (et sa nature).
 *
 *  QUESTIONS_PER_GAME   nombre de questions tirées au hasard
 *  PERSONALITIES        clé -> { label, nature (nom Showdown), starter (nom Showdown), text }
 *  QUESTIONS            [{ q, answers: [{ a, pts: { clé: points } }] }]
 *
 * Tout est modifiable : ajoute des questions, change les starters ou les textes.
 */
export const QUESTIONS_PER_GAME = 10;

export const INTRO = [
  'Bienvenue !',
  'Avant de commencer ton aventure, tu vas répondre à quelques questions.',
  'Réponds sincèrement : il n’y a ni bonne ni mauvaise réponse.',
  'Prêt ? Alors, c’est parti !',
];

export const PERSONALITIES = {
  hardi:   { label: 'Hardi',    nature: 'Hardy',   starter: 'Charmander', text: ['Tu fonces sans hésiter et tu aimes prendre les choses en main.', 'Perdre ? Très peu pour toi.'] },
  docile:  { label: 'Docile',   nature: 'Docile',  starter: 'Bulbasaur',  text: ['Tu es facile à vivre et tu sais écouter les autres.', 'On peut toujours compter sur toi.'] },
  brave:   { label: 'Brave',    nature: 'Brave',   starter: 'Torchic',    text: ['Le danger ne te fait pas peur, au contraire.', 'Tu es le premier à aider quand ça va mal.'] },
  jovial:  { label: 'Jovial',   nature: 'Jolly',   starter: 'Piplup',     text: ['Ta bonne humeur est contagieuse.', 'Avec toi, on ne s’ennuie jamais.'] },
  malin:   { label: 'Malin',    nature: 'Impish',  starter: 'Totodile',   text: ['Tu as toujours une idée derrière la tête.', 'Les farces, c’est un peu ta spécialité.'] },
  naif:    { label: 'Naïf',     nature: 'Naive',   starter: 'Tepig',      text: ['Tu crois en ce qu’on te dit et tu vois le bon côté des choses.', 'Ta sincérité fait plaisir à voir.'] },
  timide:  { label: 'Timide',   nature: 'Timid',   starter: 'Cyndaquil',  text: ['Tu es discret et un peu réservé.', 'Mais quand ça compte vraiment, tu es là.'] },
  presse:  { label: 'Pressé',   nature: 'Hasty',   starter: 'Chimchar',   text: ['Attendre, ce n’est pas ton truc.', 'Tu préfères agir vite, quitte à corriger après.'] },
  malpoli: { label: 'Malpoli',  nature: 'Sassy',   starter: 'Snivy',      text: ['Tu dis ce que tu penses, sans filtre.', 'Certains trouvent ça insolent ; toi, tu trouves ça honnête.'] },
  calme:   { label: 'Calme',    nature: 'Calm',    starter: 'Chikorita',  text: ['Rien ne semble pouvoir te faire perdre ton sang-froid.', 'Les autres se sentent apaisés près de toi.'] },
  relax:   { label: 'Relax',    nature: 'Relaxed', starter: 'Turtwig',    text: ['Tu prends la vie comme elle vient.', 'Pourquoi courir quand on peut marcher ?'] },
  solo:    { label: 'Solo',     nature: 'Lonely',  starter: 'Treecko',    text: ['Tu es indépendant et tu aimes faire les choses à ta façon.', 'Ça ne t’empêche pas d’être loyal envers tes amis.'] },
  bizarre: { label: 'Bizarre',  nature: 'Quirky',  starter: 'Pikachu',    text: ['Tu es imprévisible, même pour toi-même.', 'C’est ce qui fait tout ton charme.'] },
  assure:  { label: 'Assuré',   nature: 'Bold',    starter: 'Squirtle',   text: ['Tu es sûr de toi et tu tiens parole.', 'Les autres te font confiance naturellement.'] },
  doux:    { label: 'Doux',     nature: 'Mild',    starter: 'Mudkip',     text: ['Tu es gentil et attentionné.', 'Tu fais toujours attention aux sentiments des autres.'] },
  serieux: { label: 'Sérieux',  nature: 'Serious', starter: 'Oshawott',   text: ['Tu es appliqué et tu ne laisses rien au hasard.', 'Quand tu commences quelque chose, tu le finis.'] },
};

export const QUESTIONS = [
  { q: 'Un ami a des ennuis à l’autre bout de la ville. Que fais-tu ?', answers: [
    { a: 'J’y cours tout de suite !', pts: { brave: 2, presse: 1 } },
    { a: 'Je me renseigne d’abord sur ce qui se passe.', pts: { serieux: 2, calme: 1 } },
    { a: 'J’appelle quelqu’un de plus compétent.', pts: { timide: 2 } },
  ] },
  { q: 'Tu trouves un portefeuille par terre.', answers: [
    { a: 'Je le rapporte tout de suite.', pts: { serieux: 2, docile: 1 } },
    { a: 'Je jette un œil dedans… par curiosité.', pts: { malin: 2, bizarre: 1 } },
    { a: 'Je le laisse, ce n’est pas mon problème.', pts: { solo: 2, malpoli: 1 } },
  ] },
  { q: 'On te propose de partir à l’aventure demain, sans rien préparer.', answers: [
    { a: 'Génial, j’adore l’imprévu !', pts: { jovial: 2, naif: 1 } },
    { a: 'D’accord, mais je fais quand même une liste.', pts: { serieux: 1, assure: 1 } },
    { a: 'Non merci, je suis bien chez moi.', pts: { relax: 2 } },
  ] },
  { q: 'Dans un groupe, tu es plutôt…', answers: [
    { a: 'Celui qui décide.', pts: { hardi: 2, assure: 1 } },
    { a: 'Celui qui aide les autres.', pts: { docile: 2, doux: 1 } },
    { a: 'Celui qui fait sa part dans son coin.', pts: { solo: 2 } },
    { a: 'Celui qui fait rire tout le monde.', pts: { jovial: 2 } },
  ] },
  { q: 'Quelqu’un a trente minutes de retard à votre rendez-vous.', answers: [
    { a: 'Je bouillonne.', pts: { presse: 2, hardi: 1 } },
    { a: 'Pas grave, j’en profite pour me poser.', pts: { relax: 2, calme: 1 } },
    { a: 'Je pars sans l’attendre.', pts: { malpoli: 2 } },
  ] },
  { q: 'Quelqu’un se moque de toi devant tout le monde.', answers: [
    { a: 'Je réponds du tac au tac.', pts: { malpoli: 2, malin: 1 } },
    { a: 'Je fais comme si de rien n’était.', pts: { calme: 2 } },
    { a: 'Ça me touche, même si je ne le montre pas.', pts: { timide: 2, doux: 1 } },
  ] },
  { q: 'Ton plat préféré n’est plus disponible au restaurant.', answers: [
    { a: 'Je choisis au hasard, on verra bien !', pts: { bizarre: 2, naif: 1 } },
    { a: 'Je râle un peu, puis je prends autre chose.', pts: { hardi: 1, malpoli: 1 } },
    { a: 'Je prends la même chose que mon voisin.', pts: { docile: 2 } },
  ] },
  { q: 'Un examen important a lieu demain.', answers: [
    { a: 'Je révise jusqu’au bout.', pts: { serieux: 2 } },
    { a: 'Je dors, je verrai bien.', pts: { relax: 2, naif: 1 } },
    { a: 'Je stresse énormément.', pts: { timide: 2 } },
  ] },
  { q: 'Tu préfères…', answers: [
    { a: 'Une grande fête pleine de monde.', pts: { jovial: 2, presse: 1 } },
    { a: 'Une soirée tranquille à la maison.', pts: { relax: 2, doux: 1 } },
    { a: 'Une balade seul dans la nature.', pts: { solo: 2, calme: 1 } },
  ] },
  { q: 'Quelqu’un te confie un secret.', answers: [
    { a: 'Il est en sécurité avec moi.', pts: { assure: 2, serieux: 1 } },
    { a: 'Euh… j’ai du mal à garder les secrets.', pts: { naif: 2 } },
    { a: 'Ça pourra toujours servir…', pts: { malin: 2 } },
  ] },
  { q: 'Un inconnu te demande son chemin.', answers: [
    { a: 'Je l’accompagne carrément.', pts: { doux: 2, docile: 1 } },
    { a: 'Je lui explique vite fait.', pts: { presse: 1, serieux: 1 } },
    { a: 'Je fais semblant de ne pas entendre.', pts: { timide: 1, solo: 1 } },
  ] },
  { q: 'Tu perds une partie de justesse.', answers: [
    { a: 'Revanche, tout de suite !', pts: { hardi: 2, brave: 1 } },
    { a: 'Bien joué à l’adversaire.', pts: { calme: 2, doux: 1 } },
    { a: 'C’est la faute du jeu.', pts: { malpoli: 2 } },
  ] },
  { q: 'En pleine nuit, tu entends un bruit étrange au grenier.', answers: [
    { a: 'Je monte voir, lampe en main.', pts: { brave: 2, assure: 1 } },
    { a: 'Je réveille quelqu’un.', pts: { timide: 2 } },
    { a: 'Je me rendors.', pts: { relax: 2 } },
  ] },
  { q: 'On te dit que tu es imprévisible.', answers: [
    { a: 'C’est vrai, et j’adore ça.', pts: { bizarre: 2 } },
    { a: 'Ah bon ? Pourtant j’ai mes habitudes.', pts: { serieux: 1, calme: 1 } },
    { a: 'Je préfère qu’on me trouve fiable.', pts: { assure: 2 } },
  ] },
  { q: 'Tes amis t’organisent une fête surprise.', answers: [
    { a: 'Je suis ému aux larmes !', pts: { doux: 2, naif: 1 } },
    { a: 'Je l’avais deviné depuis longtemps.', pts: { malin: 2 } },
    { a: 'Je suis content, mais un peu gêné.', pts: { timide: 1, docile: 1 } },
  ] },
  { q: 'Face à un défi très difficile…', answers: [
    { a: 'Je fonce, on verra bien.', pts: { brave: 2, presse: 1 } },
    { a: 'Je prépare un plan.', pts: { serieux: 1, assure: 1 } },
    { a: 'Je cherche quelqu’un pour m’aider.', pts: { docile: 2 } },
  ] },
  { q: 'Quelle est ta plus grande qualité ?', answers: [
    { a: 'Le courage.', pts: { brave: 2 } },
    { a: 'La gentillesse.', pts: { doux: 2 } },
    { a: 'L’humour.', pts: { jovial: 2 } },
    { a: 'L’indépendance.', pts: { solo: 2 } },
  ] },
  { q: 'Tu viens de gagner un peu d’argent.', answers: [
    { a: 'Je le dépense tout de suite !', pts: { presse: 2, jovial: 1 } },
    { a: 'Je le mets de côté.', pts: { serieux: 1, calme: 1 } },
    { a: 'Je m’en sers pour faire une blague à quelqu’un.', pts: { malin: 2, bizarre: 1 } },
  ] },
  { q: 'Quelqu’un te passe devant dans la file d’attente.', answers: [
    { a: 'Je lui fais remarquer, fermement.', pts: { hardi: 2, assure: 1 } },
    { a: 'Je soupire, mais je ne dis rien.', pts: { docile: 1, timide: 1 } },
    { a: 'Je double deux personnes à mon tour.', pts: { malpoli: 2 } },
  ] },
  { q: 'Le matin, au réveil…', answers: [
    { a: 'Debout d’un bond, plein d’énergie !', pts: { jovial: 1, presse: 1 } },
    { a: 'Encore cinq minutes… ou trente.', pts: { relax: 2 } },
    { a: 'Ça dépend complètement des jours.', pts: { bizarre: 2 } },
  ] },
];
