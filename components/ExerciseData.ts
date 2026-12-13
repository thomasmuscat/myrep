// Types pour les données d'exercices
export interface ExerciseData {
  id: string;
  name: string;
  category: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  imageUrl: string;
  description: string;
}

// Catégories d'exercices
export const exerciseCategories = [
  { id: 'pectoraux', name: 'Pectoraux' },
  { id: 'dos', name: 'Dos' },
  { id: 'epaules', name: 'Épaules' },
  { id: 'bras', name: 'Bras' },
  { id: 'jambes', name: 'Jambes' },
  { id: 'abdominaux', name: 'Abdominaux' },
  { id: 'force', name: 'Force' },
  { id: 'masse', name: 'Masse' },
  { id: 'tonicite', name: 'Tonicité' },
  { id: 'endurance', name: 'Endurance' },
  { id: 'explosivite', name: 'Explosivité' }
];

// Liste des exercices
export const exercisesList: ExerciseData[] = [
  // PECTORAUX
  {
    id: 'developpe-couche',
    name: 'Développé couché',
    category: 'pectoraux',
    primaryMuscles: ['Pectoraux'],
    secondaryMuscles: ['Triceps', 'Épaules antérieures'],
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Allongez-vous sur un banc plat, saisissez la barre avec une prise légèrement plus large que la largeur des épaules, et abaissez-la jusqu'à la poitrine avant de la repousser vers le haut."
  },
  {
    id: 'developpe-incline',
    name: 'Développé incliné',
    category: 'pectoraux',
    primaryMuscles: ['Pectoraux supérieurs'],
    secondaryMuscles: ['Triceps', 'Épaules antérieures'],
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Allongez-vous sur un banc incliné, saisissez la barre avec une prise légèrement plus large que la largeur des épaules, et abaissez-la jusqu'à la poitrine avant de la repousser vers le haut."
  },
  {
    id: 'developpe-decline',
    name: 'Développé décliné',
    category: 'pectoraux',
    primaryMuscles: ['Pectoraux inférieurs'],
    secondaryMuscles: ['Triceps', 'Épaules antérieures'],
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Allongez-vous sur un banc décliné, saisissez la barre avec une prise légèrement plus large que la largeur des épaules, et abaissez-la jusqu'à la poitrine avant de la repousser vers le haut."
  },
  {
    id: 'ecarte-halteres',
    name: 'Écarté avec haltères',
    category: 'pectoraux',
    primaryMuscles: ['Pectoraux'],
    secondaryMuscles: ['Épaules antérieures'],
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Allongez-vous sur un banc plat avec un haltère dans chaque main, bras tendus au-dessus de la poitrine. Abaissez les bras sur les côtés en gardant les coudes légèrement fléchis, puis revenez à la position initiale."
  },
  {
    id: 'dips',
    name: 'Dips',
    category: 'pectoraux',
    primaryMuscles: ['Pectoraux inférieurs', 'Triceps'],
    secondaryMuscles: ['Épaules antérieures'],
    imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1738&q=80',
    description: "Placez-vous entre deux barres parallèles, soutenez votre poids avec les bras tendus, puis abaissez votre corps en fléchissant les coudes jusqu'à ce que vos épaules soient au niveau de vos coudes."
  },
  {
    id: 'pompes',
    name: 'Pompes',
    category: 'pectoraux',
    primaryMuscles: ['Pectoraux'],
    secondaryMuscles: ['Triceps', 'Épaules antérieures', 'Core'],
    imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1738&q=80',
    description: "En position de planche, abaissez votre corps jusqu'à ce que votre poitrine soit près du sol, puis poussez pour revenir à la position de départ."
  },

  // DOS
  {
    id: 'traction',
    name: 'Traction',
    category: 'dos',
    primaryMuscles: ['Grand dorsal', 'Rhomboïdes'],
    secondaryMuscles: ['Biceps', 'Avant-bras'],
    imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1738&q=80',
    description: "Suspendez-vous à une barre avec les mains écartées plus que la largeur des épaules, puis tirez votre corps vers le haut jusqu'à ce que votre menton dépasse la barre."
  },
  {
    id: 'rowing-barre',
    name: 'Rowing barre',
    category: 'dos',
    primaryMuscles: ['Grand dorsal', 'Rhomboïdes', 'Trapèzes'],
    secondaryMuscles: ['Biceps', 'Avant-bras'],
    imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1738&q=80',
    description: "Penchez-vous en avant avec le dos droit, saisissez une barre et tirez-la vers votre abdomen en serrant les omoplates ensemble."
  },
  {
    id: 'rowing-haltere',
    name: 'Rowing haltère',
    category: 'dos',
    primaryMuscles: ['Grand dorsal', 'Rhomboïdes'],
    secondaryMuscles: ['Biceps', 'Trapèzes'],
    imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1738&q=80',
    description: "Placez un genou et une main sur un banc, le dos parallèle au sol. Avec l'autre main, tirez un haltère vers votre hanche en gardant le coude près du corps."
  },
  { id: 'tirage-vertical',
    name: 'Tirage vertical',
    category: 'dos',
    primaryMuscles: ['Grand dorsal'],
    secondaryMuscles: ['Biceps', 'Épaules postérieures'],
    imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1738&q=80',
    description: "Assis face à une machine, saisissez la barre et tirez-la vers le bas jusqu'à ce qu'elle touche votre poitrine ou vos épaules."
  },
  {
    id: 'tirage-horizontal',
    name: 'Tirage horizontal',
    category: 'dos',
    primaryMuscles: ['Grand dorsal', 'Rhomboïdes'],
    secondaryMuscles: ['Biceps', 'Trapèzes'],
    imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1738&q=80',
    description: "Assis face à une machine, tirez la poignée vers votre abdomen en gardant le dos droit et en serrant les omoplates."
  },
  {
    id: 'souleve-de-terre',
    name: 'Soulevé de terre',
    category: 'dos',
    primaryMuscles: ['Lombaires', 'Ischio-jambiers'],
    secondaryMuscles: ['Fessiers', 'Trapèzes', 'Avant-bras'],
    imageUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1738&q=80',
    description: "Debout devant une barre, fléchissez les hanches et les genoux pour saisir la barre, puis redressez-vous en gardant le dos droit."
  },

  // ÉPAULES
  {
    id: 'developpe-militaire',
    name: 'Développé militaire',
    category: 'epaules',
    primaryMuscles: ['Deltoïdes'],
    secondaryMuscles: ['Triceps', 'Trapèzes'],
    imageUrl: 'https://images.unsplash.com/photo-1532029837206-abbe2b7620e3?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Assis ou debout, poussez une barre ou des haltères au-dessus de votre tête en partant des épaules."
  },
  {
    id: 'elevation-laterale',
    name: 'Élévation latérale',
    category: 'epaules',
    primaryMuscles: ['Deltoïdes latéraux'],
    secondaryMuscles: ['Trapèzes'],
    imageUrl: 'https://images.unsplash.com/photo-1532029837206-abbe2b7620e3?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Debout avec un haltère dans chaque main, levez les bras sur les côtés jusqu'à l'horizontale."
  },
  {
    id: 'elevation-frontale',
    name: 'Élévation frontale',
    category: 'epaules',
    primaryMuscles: ['Deltoïdes antérieurs'],
    secondaryMuscles: ['Trapèzes'],
    imageUrl: 'https://images.unsplash.com/photo-1532029837206-abbe2b7620e3?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Debout avec un haltère dans chaque main, levez les bras devant vous jusqu'à l'horizontale."
  },
  {
    id: 'oiseau',
    name: 'Oiseau',
    category: 'epaules',
    primaryMuscles: ['Deltoïdes postérieurs'],
    secondaryMuscles: ['Rhomboïdes', 'Trapèzes'],
    imageUrl: 'https://images.unsplash.com/photo-1532029837206-abbe2b7620e3?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Penché en avant, levez les bras sur les côtés en gardant les coudes légèrement fléchis."
  },
  {
    id: 'shrugs',
    name: 'Shrugs',
    category: 'epaules',
    primaryMuscles: ['Trapèzes'],
    secondaryMuscles: ['Deltoïdes'],
    imageUrl: 'https://images.unsplash.com/photo-1532029837206-abbe2b7620e3?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Debout avec des haltères dans les mains, haussez les épaules vers les oreilles."
  },

  // BRAS
  {
    id: 'curl-biceps',
    name: 'Curl biceps',
    category: 'bras',
    primaryMuscles: ['Biceps'],
    secondaryMuscles: ['Avant-bras'],
    imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Debout avec un haltère dans chaque main, fléchissez les coudes pour amener les haltères vers vos épaules."
  },
  {
    id: 'curl-marteau',
    name: 'Curl marteau',
    category: 'bras',
    primaryMuscles: ['Biceps', 'Brachial'],
    secondaryMuscles: ['Avant-bras'],
    imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Comme le curl biceps, mais avec les paumes face à face pendant tout le mouvement."
  },
  {
    id: 'curl-incline',
    name: 'Curl incliné',
    category: 'bras',
    primaryMuscles: ['Biceps'],
    secondaryMuscles: ['Avant-bras'],
    imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Assis sur un banc incliné, effectuez des curls avec des haltères."
  },
  {
    id: 'extension-triceps',
    name: 'Extension triceps',
    category: 'bras',
    primaryMuscles: ['Triceps'],
    secondaryMuscles: [],
    imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Allongé sur un banc, tenez un haltère à deux mains au-dessus de votre tête, puis pliez les coudes pour abaisser l'haltère derrière votre tête avant de l'étendre à nouveau."
  },
  {
    id: 'kickback',
    name: 'Kickback',
    category: 'bras',
    primaryMuscles: ['Triceps'],
    secondaryMuscles: [],
    imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Penché en avant avec un genou et une main sur un banc, tenez un haltère dans l'autre main avec le coude plié à 90°, puis étendez le bras vers l'arrière."
  },
  {
    id: 'barre-au-front',
    name: 'Barre au front',
    category: 'bras',
    primaryMuscles: ['Triceps'],
    secondaryMuscles: [],
    imageUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Allongé sur un banc, abaissez une barre vers votre front en pliant les coudes, puis étendez les bras."
  },

  // JAMBES
  {
    id: 'squat',
    name: 'Squat',
    category: 'jambes',
    primaryMuscles: ['Quadriceps', 'Fessiers'],
    secondaryMuscles: ['Ischio-jambiers', 'Lombaires'],
    imageUrl: 'https://images.unsplash.com/photo-1574680178050-55c6a6a96e0a?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Debout avec une barre sur les épaules, fléchissez les genoux et les hanches pour descendre, puis remontez."
  },
  {
    id: 'presse-a-cuisses',
    name: 'Presse à cuisses',
    category: 'jambes',
    primaryMuscles: ['Quadriceps', 'Fessiers'],
    secondaryMuscles: ['Ischio-jambiers'],
    imageUrl: 'https://images.unsplash.com/photo-1574680178050-55c6a6a96e0a?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Assis sur une machine, poussez la plateforme avec vos pieds en étendant les genoux et les hanches."
  },
  {
    id: 'extension-de-jambes',
    name: 'Extension de jambes',
    category: 'jambes',
    primaryMuscles: ['Quadriceps'],
    secondaryMuscles: [],
    imageUrl: 'https://images.unsplash.com/photo-1574680178050-55c6a6a96e0a?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Assis sur une machine, étendez vos jambes devant vous en soulevant le poids."
  },
  {
    id: 'curl-de-jambes',
    name: 'Curl de jambes',
    category: 'jambes',
    primaryMuscles: ['Ischio-jambiers'],
    secondaryMuscles: [],
    imageUrl: 'https://images.unsplash.com/photo-1574680178050-55c6a6a96e0a?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Allongé sur une machine, fléchissez les genoux pour soulever le poids vers vos fessiers."
  },
  {
    id: 'fentes',
    name: 'Fentes',
    category: 'jambes',
    primaryMuscles: ['Quadriceps', 'Fessiers'],
    secondaryMuscles: ['Ischio-jambiers', 'Mollets'],
    imageUrl: 'https://images.unsplash.com/photo-1574680178050-55c6a6a96e0a?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Debout, faites un grand pas en avant et abaissez votre corps jusqu'à ce que les deux genoux soient pliés à environ 90 degrés."
  },
  {
    id: 'mollets-debout',
    name: 'Mollets debout',
    category: 'jambes',
    primaryMuscles: ['Mollets'],
    secondaryMuscles: [],
    imageUrl: 'https://images.unsplash.com/photo-1574680178050-55c6a6a96e0a?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Debout sur une plateforme avec les talons dans le vide, soulevez-vous sur la pointe des pieds puis redescendez."
  },

  // ABDOMINAUX
  {
    id: 'crunch',
    name: 'Crunch',
    category: 'abdominaux',
    primaryMuscles: ['Abdominaux supérieurs'],
    secondaryMuscles: [],
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Allongé sur le dos avec les genoux pliés, soulevez les épaules du sol en contractant les abdominaux."
  },
  {
    id: 'releve-de-jambes',
    name: 'Relevé de jambes',
    category: 'abdominaux',
    primaryMuscles: ['Abdominaux inférieurs'],
    secondaryMuscles: ['Fléchisseurs de la hanche'],
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Allongé sur le dos, soulevez vos jambes tendues vers le plafond, puis redescendez-les sans toucher le sol."
  },
  {
    id: 'planche',
    name: 'Planche',
    category: 'abdominaux',
    primaryMuscles: ['Abdominaux', 'Core'],
    secondaryMuscles: ['Épaules', 'Fessiers'],
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "En appui sur les avant-bras et les orteils, maintenez votre corps en ligne droite en contractant les abdominaux."
  },
  {
    id: 'mountain-climber',
    name: 'Mountain climber',
    category: 'abdominaux',
    primaryMuscles: ['Abdominaux', 'Core'],
    secondaryMuscles: ['Épaules', 'Hanches'],
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "En position de pompe, ramenez alternativement les genoux vers la poitrine dans un mouvement rapide."
  },
  {
    id: 'russian-twist',
    name: 'Russian twist',
    category: 'abdominaux',
    primaryMuscles: ['Obliques'],
    secondaryMuscles: ['Abdominaux'],
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "Assis avec les genoux pliés et le torse incliné vers l'arrière, tournez le haut du corps d'un côté à l'autre."
  },
  {
    id: 'gainage-lateral',
    name: 'Gainage latéral',
    category: 'abdominaux',
    primaryMuscles: ['Obliques'],
    secondaryMuscles: ['Abdominaux', 'Épaules'],
    imageUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1740&q=80',
    description: "En appui sur un avant-bras et le côté du pied, maintenez votre corps en ligne droite en contractant les abdominaux."
  }
];

// Fonction pour obtenir un exercice par son ID
export function getExerciseById(id: string): ExerciseData | undefined {
  return exercisesList.find(exercise => exercise.id === id);
}

// Fonction pour obtenir les exercices par catégorie
export function getExercisesByCategory(category: string): ExerciseData[] {
  return exercisesList.filter(exercise => exercise.category === category);
}

// Fonction pour obtenir les exercices par muscle primaire
export function getExercisesByMuscle(muscle: string): ExerciseData[] {
  return exercisesList.filter(exercise => 
    exercise.primaryMuscles.includes(muscle) || 
    exercise.secondaryMuscles.includes(muscle)
  );
}