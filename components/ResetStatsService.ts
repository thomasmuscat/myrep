import { collection, getDocs, doc, updateDoc, deleteDoc, query, where } from 'firebase/firestore';
import { firestore, auth } from './FirebaseConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Fonction pour obtenir les clés de stockage spécifiques à l'utilisateur
const getUserStorageKey = (baseKey: string): string => {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    console.warn('Aucun utilisateur connecté, utilisation de la clé par défaut');
    return baseKey;
  }
  return `${baseKey}_${currentUser.uid}`;
};

// Clés pour le stockage local
const WORKOUT_HISTORY_KEY = 'myRep_workout_history';

/**
 * Réinitialise toutes les statistiques d'entraînement pour tous les utilisateurs
 * Cette fonction supprime l'historique des séances tout en conservant les séances elles-mêmes
 * Note: Cette fonction ne devrait être accessible qu'aux administrateurs
 */
export const resetAllWorkoutStats = async (): Promise<{ success: boolean, message: string }> => {
  try {
    // 1. Réinitialiser les statistiques dans Firebase
    // Supprimer toutes les entrées d'historique de séances
    const historySnapshot = await getDocs(collection(firestore, 'workout_history'));
    
    // Supprimer chaque document d'historique
    const deletePromises = historySnapshot.docs.map(doc => deleteDoc(doc.ref));
    await Promise.all(deletePromises);
    
    console.log(`${historySnapshot.size} entrées d'historique supprimées de Firebase`);
    
    // 2. Réinitialiser les statistiques dans AsyncStorage pour tous les utilisateurs
    // Note: Ceci est une opération potentiellement lourde et devrait être optimisée dans une application de production
    const allKeys = await AsyncStorage.getAllKeys();
    const historyKeys = allKeys.filter(key => key.startsWith(WORKOUT_HISTORY_KEY));
    
    if (historyKeys.length > 0) {
      await AsyncStorage.multiRemove(historyKeys);
      console.log(`${historyKeys.length} clés d'historique supprimées d'AsyncStorage`);
    }
    
    return { 
      success: true, 
      message: `Statistiques réinitialisées avec succès. ${historySnapshot.size} entrées d'historique supprimées.` 
    };
  } catch (error) {
    console.error('Erreur lors de la réinitialisation des statistiques:', error);
    return { 
      success: false, 
      message: `Erreur lors de la réinitialisation des statistiques: ${error}` 
    };
  }
};

/**
 * Réinitialise les statistiques d'entraînement pour un utilisateur spécifique
 */
export const resetUserWorkoutStats = async (userId: string): Promise<{ success: boolean, message: string }> => {
  try {
    // Vérifier si l'utilisateur actuel est celui dont on réinitialise les stats ou un admin
    const currentUser = auth.currentUser;
    if (!currentUser) {
      return { 
        success: false, 
        message: 'Aucun utilisateur connecté' 
      };
    }
    
    // Vérifier si l'utilisateur actuel est autorisé à réinitialiser ces statistiques
    if (currentUser.uid !== userId) {
      // Vérifier si l'utilisateur est un administrateur (à implémenter selon vos besoins)
      const isAdmin = false; // Remplacer par votre logique d'administration
      
      if (!isAdmin) {
        return { 
          success: false, 
          message: 'Vous n\'êtes pas autorisé à réinitialiser les statistiques d\'un autre utilisateur' 
        };
      }
    }
    
    // 1. Supprimer toutes les entrées d'historique pour cet utilisateur dans Firebase
    const userHistoryQuery = query(
      collection(firestore, 'workout_history'),
      where('userId', '==', userId)
    );
    
    const historySnapshot = await getDocs(userHistoryQuery);
    
    // Supprimer chaque document d'historique
    const deletePromises = historySnapshot.docs.map(doc => deleteDoc(doc.ref));
    await Promise.all(deletePromises);
    
    console.log(`${historySnapshot.size} entrées d'historique supprimées pour l'utilisateur ${userId}`);
    
    // 2. Réinitialiser les statistiques dans AsyncStorage pour cet utilisateur
    const userHistoryKey = `${WORKOUT_HISTORY_KEY}_${userId}`;
    await AsyncStorage.removeItem(userHistoryKey);
    
    console.log(`Historique des séances réinitialisé dans AsyncStorage pour l'utilisateur ${userId}`);
    
    return { 
      success: true, 
      message: `Statistiques réinitialisées avec succès pour l'utilisateur. ${historySnapshot.size} entrées d'historique supprimées.` 
    };
  } catch (error) {
    console.error('Erreur lors de la réinitialisation des statistiques:', error);
    return { 
      success: false, 
      message: `Erreur lors de la réinitialisation des statistiques: ${error}` 
    };
  }
};