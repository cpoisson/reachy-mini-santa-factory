# Vie privée

Traduction de la section « Privacy » du [README](README.md).

À jouer avec un grand à côté : c'est la règle du Père Noël. Le robot bouge la tête, le corps et les antennes :
gardez les petits doigts loin des pièces qui bougent, et le robot sur une table stable.

## Ce qui sort de la maison

Quand le chef d'atelier écoute, le son du micro du robot et la transcription de ce qui est dit partent par
internet vers le service de voix que Pollen Robotics fait tourner sur Hugging Face, qui répond avec la voix du
chef d'atelier. Ce que le jeu dit au chef d'atelier de l'écran part vers le même service.

## Le micro

À la voix, il est ouvert tant que le jeu attend un enfant, pas pendant que le chef d'atelier parle, et coupé tant
que la page est cachée. Au bout d'environ trois minutes sans que personne ne joue, le jeu revient à son écran
d'accueil et n'écoute plus. Au clavier, il est coupé, sauf quand un adulte maintient la touche P (30 secondes au
plus).

## La caméra

Le robot garde sa caméra allumée, mais cette application ne prend aucune photo : aucune image n'est analysée,
envoyée ni gardée.

## Les prénoms

Les prénoms que vous tapez sont gardés dans ce navigateur et envoyés au robot et à ce service pour la partie en
cours ; l'application ne les garde qu'en mémoire et ne les écrit jamais sur le robot. D'autres applications du
robot ouvertes dans le même navigateur peuvent les lire, car les applications du robot partagent son adresse :
utilisez des pseudos si vous préférez. « Oublier les joueurs », dans les réglages, les efface.

## Votre réseau

Ne jouez que sur un réseau domestique de confiance. Tout appareil de ce réseau peut joindre l'application du
robot sans mot de passe, et donc changer ce que le chef d'atelier dit aux enfants, allumer le micro du robot et
lire ce qui est dit. Ouvrez le jeu à un seul endroit à la fois : pas dans un navigateur et dans le panneau de
l'application de bureau en même temps.
