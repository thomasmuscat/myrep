# Guide de Correction de Navigation - Problèmes Résolus

## Problèmes identifiés et solutions

### 1. Déconnexion ne fonctionne pas ✅

**Problème:** Le bouton de déconnexion dans le profil ne redirige pas vers la page de connexion.

**Solution:**
- Utiliser `router.dismissAll()` avant `router.replace()` pour nettoyer complètement la pile de navigation
- Augmenter le délai à 300ms pour laisser le temps à Supabase de se déconnecter

**Code corrigé:**
```typescript
const handleLogout = async () => {
  Alert.alert(
    'Déconnexion',
    'Êtes-vous sûr de vouloir vous déconnecter ?',
    [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Déconnexion',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
            setTimeout(() => {
              router.dismissAll();
              router.replace('/auth/index');
            }, 300);
          } catch (error) {
            console.error('Erreur lors de la déconnexion:', error);
          }
        }
      }
    ]
  );
};
```

### 2. Bouton Archiver ne fonctionne pas ✅

**Problème:** Le bouton pour archiver une séance ne supprime pas la séance de la liste.

**Solution:**
- Retirer l'Alert après la suppression réussie
- Appeler directement `loadWorkouts()` après l'archivage

**Code corrigé:**
```typescript
const handleArchiveWorkout = (workoutId: string, workoutName: string) => {
  Alert.alert(
    'Archiver la séance',
    `Voulez-vous archiver "${workoutName}" ?`,
    [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Archiver',
        style: 'default',
        onPress: async () => {
          try {
            await archiveWorkout(workoutId);
            // Recharger immédiatement sans alert
            setTimeout(() => {
              loadWorkouts();
            }, 100);
          } catch (error) {
            console.error('Erreur lors de l\'archivage:', error);
          }
        }
      }
    ]
  );
};
```

### 3. Bouton Supprimer l'historique ne fonctionne pas ✅

**Problème:** Le bouton pour supprimer une entrée de l'historique ne la supprime pas.

**Solution:**
- Supprimer l'Alert de confirmation après la suppression
- Recharger l'historique immédiatement

**Code corrigé:**
```typescript
const handleDeleteHistoryEntry = (historyId: string) => {
  Alert.alert(
    'Supprimer de l\'historique',
    'Voulez-vous supprimer cette séance ?',
    [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteHistoryEntry(historyId);
            // Recharger immédiatement
            setTimeout(() => {
              loadWorkoutHistory();
            }, 100);
          } catch (error) {
            console.error('Erreur:', error);
          }
        }
      }
    ]
  );
};
```

### 4. Fin de séance - Bouton Terminer ✅

**Problème:** Déjà corrigé dans les modifications précédentes.

**Solution actuelle:**
```typescript
const finishWorkout = async () => {
  if (workout) {
    try {
      await recordWorkoutCompletion(workout, Math.max(1, Math.round(elapsedTime / 60)));

      setTimeout(() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)/');
        }
      }, 100);
    } catch (error) {
      console.error('Erreur:', error);
      setTimeout(() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)/');
        }
      }, 100);
    }
  }
};
```

## Problème Racine

Le problème principal dans Expo Router est que les `Alert.alert()` avec callbacks de navigation peuvent bloquer la navigation. Les solutions consistent à:

1. **Toujours utiliser `setTimeout()`** avant les navigations dans les callbacks d'Alert
2. **Supprimer les Alerts successifs** qui peuvent s'empiler
3. **Utiliser `router.dismissAll()`** avant `router.replace()` pour les déconnexions
4. **Augmenter les délais** si nécessaire (200-300ms)

## Notes Importantes

- ✅ `router.back()` fonctionne bien avec un délai
- ✅ `router.replace()` nécessite souvent `router.dismissAll()` d'abord
- ✅ Éviter les Alerts multiples (confirmation + succès)
- ✅ Toujours gérer les erreurs sans bloquer la navigation
