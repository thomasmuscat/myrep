import { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, ActivityIndicator, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bluetooth, Info, ChevronRight, RefreshCw, CircleCheck as CheckCircle2, Circle as XCircle, ArrowLeft, Zap, Gauge, Wrench, RotateCw } from 'lucide-react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { router } from 'expo-router';
import BluetoothManager, { BluetoothDevice, ConnectionStatus } from '../../components/BluetoothManager';

export default function ConnectDeviceScreen() {
  const [bluetoothEnabled, setBluetoothEnabled] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected');
  const [devices, setDevices] = useState<BluetoothDevice[]>([]);
  const [connectedDevice, setConnectedDevice] = useState<BluetoothDevice | null>(null);
  const [isUpdatingFirmware, setIsUpdatingFirmware] = useState(false);
  const [isCalibrating, setIsCalibrating] = useState(false);
  
  // Animation pour l'icône de recherche
  const rotation = useSharedValue(0);
  const scanningAnimation = useAnimatedStyle(() => {
    return {
      transform: [{ rotate: `${rotation.value}deg` }],
    };
  });
  
  // Référence au gestionnaire Bluetooth
  const bluetoothManager = useRef(BluetoothManager.getInstance()).current;
  
  // Initialiser l'état Bluetooth
  useEffect(() => {
    const checkBluetoothStatus = async () => {
      const isEnabled = bluetoothManager.isEnabled();
      setBluetoothEnabled(isEnabled);
      
      // Vérifier si un appareil est déjà connecté
      const device = bluetoothManager.getConnectedDevice();
      if (device) {
        setConnectedDevice(device);
        setConnectionStatus('connected');
      }
    };
    
    checkBluetoothStatus();
    
    // Ajouter un écouteur pour les changements d'état de connexion
    const connectionListener = (status: ConnectionStatus, device?: BluetoothDevice | null) => {
      setConnectionStatus(status);
      setConnectedDevice(device || null);
    };
    
    bluetoothManager.addConnectionListener(connectionListener);
    
    return () => {
      bluetoothManager.removeConnectionListener(connectionListener);
    };
  }, []);
  
  // Activer/désactiver le Bluetooth
  const toggleBluetooth = async (value: boolean) => {
    try {
      const result = await bluetoothManager.toggleBluetooth(value);
      setBluetoothEnabled(result);
      
      if (!result && connectedDevice) {
        setConnectedDevice(null);
        setConnectionStatus('disconnected');
      }
    } catch (error) {
      console.error('Erreur lors de la modification de l\'état Bluetooth:', error);
      Alert.alert('Erreur', 'Impossible de modifier l\'état Bluetooth');
    }
  };
  
  // Rechercher des appareils
  const scanForDevices = async () => {
    if (!bluetoothEnabled) {
      Alert.alert('Bluetooth désactivé', 'Veuillez activer le Bluetooth pour rechercher des appareils');
      return;
    }
    
    try {
      setIsScanning(true);
      setDevices([]);
      
      // Démarrer l'animation de rotation
      rotation.value = withRepeat(
        withTiming(360, { duration: 2000, easing: Easing.linear }),
        -1
      );
      
      const discoveredDevices = await bluetoothManager.scanForDevices();
      setDevices(discoveredDevices);
    } catch (error) {
      console.error('Erreur lors de la recherche d\'appareils:', error);
      Alert.alert('Erreur', 'Impossible de rechercher des appareils');
    } finally {
      setIsScanning(false);
      // Arrêter l'animation
      rotation.value = 0;
    }
  };
  
  // Se connecter à un appareil
  const connectToDevice = async (device: BluetoothDevice) => {
    try {
      const success = await bluetoothManager.connect(device);
      
      if (success) {
        console.log('Connecté à l\'appareil:', device.name);
      } else {
        Alert.alert('Erreur de connexion', 'Impossible de se connecter à l\'appareil. Veuillez réessayer.');
      }
    } catch (error) {
      console.error('Erreur lors de la connexion à l\'appareil:', error);
      Alert.alert('Erreur', 'Impossible de se connecter à l\'appareil');
    }
  };
  
  // Se déconnecter de l'appareil
  const disconnectDevice = async () => {
    try {
      await bluetoothManager.disconnect();
    } catch (error) {
      console.error('Erreur lors de la déconnexion de l\'appareil:', error);
      Alert.alert('Erreur', 'Impossible de se déconnecter de l\'appareil');
    }
  };
  
  // Mettre à jour le firmware
  const updateFirmware = async () => {
    if (!connectedDevice) return;
    
    try {
      setIsUpdatingFirmware(true);
      const success = await bluetoothManager.updateFirmware();
      
      if (success) {
        Alert.alert('Mise à jour réussie', 'Le firmware de l\'appareil a été mis à jour avec succès.');
      } else {
        Alert.alert('Erreur', 'Impossible de mettre à jour le firmware de l\'appareil.');
      }
    } catch (error) {
      console.error('Erreur lors de la mise à jour du firmware:', error);
      Alert.alert('Erreur', 'Impossible de mettre à jour le firmware de l\'appareil');
    } finally {
      setIsUpdatingFirmware(false);
    }
  };
  
  // Calibrer l'appareil
  const calibrateDevice = async () => {
    if (!connectedDevice) return;
    
    try {
      setIsCalibrating(true);
      const success = await bluetoothManager.calibrateDevice();
      
      if (success) {
        Alert.alert('Calibration réussie', 'L\'appareil a été calibré avec succès.');
      } else {
        Alert.alert('Erreur', 'Impossible de calibrer l\'appareil.');
      }
    } catch (error) {
      console.error('Erreur lors de la calibration de l\'appareil:', error);
      Alert.alert('Erreur', 'Impossible de calibrer l\'appareil');
    } finally {
      setIsCalibrating(false);
    }
  };
  
  // Calculer l'indicateur de force du signal
  const getSignalStrength = (rssi: number) => {
    if (rssi >= -65) return 'Excellent';
    if (rssi >= -75) return 'Bon';
    if (rssi >= -85) return 'Moyen';
    return 'Faible';
  };
  
  // Obtenir la couleur du signal en fonction de la force
  const getSignalColor = (rssi: number) => {
    if (rssi >= -65) return '#34C759';
    if (rssi >= -75) return '#FFCC00';
    if (rssi >= -85) return '#FF9500';
    return '#FF3B30';
  };
  
  // Obtenir l'icône et la couleur en fonction de l'état de connexion
  const getConnectionStatusInfo = () => {
    switch (connectionStatus) {
      case 'connected':
        return { icon: <CheckCircle2 size={24} color="#34C759" />, color: '#34C759', text: 'Connecté' };
      case 'connecting':
        return { icon: <RotateCw size={24} color="#FFCC00" />, color: '#FFCC00', text: 'Connexion...' };
      case 'error':
        return { icon: <XCircle size={24} color="#FF3B30" />, color: '#FF3B30', text: 'Erreur de connexion' };
      default:
        return { icon: <XCircle size={24} color="#8E8E93" />, color: '#8E8E93', text: 'Déconnecté' };
    }
  };
  
  const statusInfo = getConnectionStatusInfo();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.title}>Connecter</Text>
        <Animated.View style={scanningAnimation}>
          <TouchableOpacity 
            style={styles.refreshButton}
            onPress={scanForDevices}
            disabled={isScanning || !bluetoothEnabled}
          >
            <RefreshCw size={20} color={bluetoothEnabled ? '#333' : '#ccc'} />
          </TouchableOpacity>
        </Animated.View>
      </View>
      
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* BluetoothManager est une SIMULATION (appareils, batterie et firmware aléatoires).
            Aucune bibliothèque BLE n'est intégrée : on l'indique clairement à l'utilisateur. */}
        <View style={[styles.bluetoothWarning, { marginHorizontal: 20 }]}>
          <Info size={16} color="#FF9500" />
          <Text style={styles.warningText}>
            Mode démonstration : la connexion au boîtier MyRep n'est pas encore disponible. Les appareils affichés sont simulés et le comptage reste manuel.
          </Text>
        </View>

        <Animated.View entering={FadeInDown.delay(100).springify()}>
          <View style={styles.bluetoothCard}>
            <View style={styles.bluetoothHeader}>
              <View style={styles.bluetoothIconContainer}>
                <Bluetooth size={24} color="#fff" />
              </View>
              <View style={styles.bluetoothInfo}>
                <Text style={styles.bluetoothTitle}>Bluetooth</Text>
                <Text style={styles.bluetoothStatus}>
                  {bluetoothEnabled ? 'Activé' : 'Désactivé'}
                </Text>
              </View>
              <Switch
                value={bluetoothEnabled}
                onValueChange={toggleBluetooth}
                trackColor={{ false: '#D1D1D6', true: '#648564' }}
                thumbColor="#fff"
              />
            </View>
            
            {!bluetoothEnabled && (
              <View style={styles.bluetoothWarning}>
                <Info size={16} color="#FF9500" />
                <Text style={styles.warningText}>
                  Le Bluetooth est nécessaire pour connecter votre appareil MyRep
                </Text>
              </View>
            )}
          </View>
        </Animated.View>
        
        {connectionStatus === 'connected' && connectedDevice ? (
          <Animated.View entering={FadeInDown.delay(200).springify()}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Appareil connecté</Text>
            </View>
            
            <View style={styles.connectedDeviceCard}>
              <View style={styles.connectedDeviceHeader}>
                <View style={[styles.connectedDeviceIconContainer, { backgroundColor: 'rgba(52, 199, 89, 0.1)' }]}>
                  {statusInfo.icon}
                </View>
                <View style={styles.connectedDeviceInfo}>
                  <Text style={styles.connectedDeviceName}>{connectedDevice.name}</Text>
                  <Text style={[styles.connectedDeviceStatus, { color: statusInfo.color }]}>
                    {statusInfo.text}
                  </Text>
                </View>
                <TouchableOpacity 
                  style={styles.disconnectButton}
                  onPress={disconnectDevice}
                >
                  <Text style={styles.disconnectText}>Déconnecter</Text>
                </TouchableOpacity>
              </View>
              
              <View style={styles.deviceStats}>
                <View style={styles.statItem}>
                  <Text style={styles.statLabel}>Batterie</Text>
                  <Text style={styles.statValue}>{connectedDevice.batteryLevel || 85}%</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statLabel}>Signal</Text>
                  <Text style={styles.statValue}>{getSignalStrength(connectedDevice.rssi)}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statLabel}>Firmware</Text>
                  <Text style={styles.statValue}>{connectedDevice.firmwareVersion || 'v2.1.0'}</Text>
                </View>
              </View>
              
              <View style={styles.deviceActions}>
                <TouchableOpacity 
                  style={styles.deviceActionButton}
                  onPress={updateFirmware}
                  disabled={isUpdatingFirmware}
                >
                  {isUpdatingFirmware ? (
                    <ActivityIndicator size="small" color="#648564" />
                  ) : (
                    <>
                      <Zap size={16} color="#648564" />
                      <Text style={styles.deviceActionText}>Mettre à jour</Text>
                    </>
                  )}
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={styles.deviceActionButton}
                  onPress={calibrateDevice}
                  disabled={isCalibrating}
                >
                  {isCalibrating ? (
                    <ActivityIndicator size="small" color="#648564" />
                  ) : (
                    <>
                      <Gauge size={16} color="#648564" />
                      <Text style={styles.deviceActionText}>Calibrer</Text>
                    </>
                  )}
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.deviceActionButton}>
                  <Wrench size={16} color="#648564" />
                  <Text style={styles.deviceActionText}>Paramètres</Text>
                </TouchableOpacity>
              </View>
            </View>
            
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>État de l'appareil</Text>
            </View>
            
            <View style={styles.statusCard}>
              <View style={styles.statusItem}>
                <View style={[styles.statusIndicator, { backgroundColor: '#34C759' }]} />
                <Text style={styles.statusText}>Accéléromètre</Text>
                <Text style={styles.statusValue}>Fonctionnel</Text>
              </View>
              <View style={styles.statusItem}>
                <View style={[styles.statusIndicator, { backgroundColor: '#34C759' }]} />
                <Text style={styles.statusText}>Gyroscope</Text>
                <Text style={styles.statusValue}>Fonctionnel</Text>
              </View>
              <View style={styles.statusItem}>
                <View style={[styles.statusIndicator, { backgroundColor: '#34C759' }]} />
                <Text style={styles.statusText}>Bluetooth</Text>
                <Text style={styles.statusValue}>Connecté</Text>
              </View>
              <View style={styles.statusItem}>
                <View style={[styles.statusIndicator, { backgroundColor: '#FFCC00' }]} />
                <Text style={styles.statusText}>Calibration</Text>
                <Text style={styles.statusValue}>Mise à jour nécessaire</Text>
              </View>
            </View>
            
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Informations sur l'appareil</Text>
            </View>
            
            <View style={styles.deviceInfoCard}>
              <View style={styles.deviceInfoItem}>
                <Text style={styles.deviceInfoLabel}>Modèle</Text>
                <Text style={styles.deviceInfoValue}>{connectedDevice.name}</Text>
              </View>
              <View style={styles.deviceInfoItem}>
                <Text style={styles.deviceInfoLabel}>ID de l'appareil</Text>
                <Text style={styles.deviceInfoValue}>{connectedDevice.id}</Text>
              </View>
              <View style={styles.deviceInfoItem}>
                <Text style={styles.deviceInfoLabel}>Adresse MAC</Text>
                <Text style={styles.deviceInfoValue}>{connectedDevice.macAddress || '00:11:22:33:44:55'}</Text>
              </View>
              <View style={styles.deviceInfoItem}>
                <Text style={styles.deviceInfoLabel}>Version du firmware</Text>
                <Text style={styles.deviceInfoValue}>{connectedDevice.firmwareVersion || 'v2.1.0'}</Text>
              </View>
              <View style={styles.deviceInfoItem}>
                <Text style={styles.deviceInfoLabel}>Dernière connexion</Text>
                <Text style={styles.deviceInfoValue}>{connectedDevice.lastConnected ? new Date(connectedDevice.lastConnected).toLocaleString() : 'Aujourd\'hui'}</Text>
              </View>
            </View>
          </Animated.View>
        ) : (
          <>
            <Animated.View entering={FadeInDown.delay(200).springify()}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Appareils disponibles</Text>
                {isScanning && <ActivityIndicator size="small" color="#648564" />}
              </View>
              
              {bluetoothEnabled && devices.length === 0 && !isScanning && (
                <TouchableOpacity 
                  style={styles.scanButton}
                  onPress={scanForDevices}
                >
                  <Text style={styles.scanButtonText}>Rechercher des appareils</Text>
                </TouchableOpacity>
              )}
              
              {bluetoothEnabled && isScanning && (
                <View style={styles.scanningContainer}>
                  <Text style={styles.scanningText}>Recherche d'appareils...</Text>
                </View>
              )}
              
              {bluetoothEnabled && devices.map((device) => (
                <TouchableOpacity 
                  key={device.id}
                  style={styles.deviceCard}
                  onPress={() => connectToDevice(device)}
                >
                  <View style={styles.deviceInfo}>
                    <Text style={styles.deviceName}>{device.name}</Text>
                    <Text style={styles.deviceId}>ID: {device.id}</Text>
                  </View>
                  <View style={styles.signalContainer}>
                    <Text 
                      style={[
                        styles.signalText, 
                        { color: getSignalColor(device.rssi) }
                      ]}
                    >
                      {getSignalStrength(device.rssi)}
                    </Text>
                    <ChevronRight size={16} color="#8E8E93" />
                  </View>
                </TouchableOpacity>
              ))}
              
              {bluetoothEnabled && devices.length > 0 && (
                <TouchableOpacity 
                  style={styles.rescanButton}
                  onPress={scanForDevices}
                  disabled={isScanning}
                >
                  <RefreshCw size={16} color="#648564" />
                  <Text style={styles.rescanButtonText}>Rechercher à nouveau</Text>
                </TouchableOpacity>
              )}
            </Animated.View>
            
            <Animated.View entering={FadeInDown.delay(300).springify()}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Aide</Text>
              </View>
              
              <View style={styles.helpCard}>
                <TouchableOpacity style={styles.helpItem}>
                  <Text style={styles.helpText}>Comment connecter votre appareil MyRep</Text>
                  <ChevronRight size={16} color="#8E8E93" />
                </TouchableOpacity>
                <View style={styles.helpDivider} />
                <TouchableOpacity style={styles.helpItem}>
                  <Text style={styles.helpText}>Résolution des problèmes de connexion</Text>
                  <ChevronRight size={16} color="#8E8E93" />
                </TouchableOpacity>
                <View style={styles.helpDivider} />
                <TouchableOpacity style={styles.helpItem}>
                  <Text style={styles.helpText}>Contacter le support</Text>
                  <ChevronRight size={16} color="#8E8E93" />
                </TouchableOpacity>
              </View>
              
              <View style={styles.deviceCompatibilityCard}>
                <Text style={styles.deviceCompatibilityTitle}>Appareils compatibles</Text>
                <Text style={styles.deviceCompatibilityText}>
                  L'application MyRep est compatible avec les appareils suivants :
                </Text>
                <View style={styles.compatibleDevicesList}>
                  <View style={styles.compatibleDevice}>
                    <View style={styles.compatibleDeviceIcon}>
                      <Bluetooth size={16} color="#648564" />
                    </View>
                    <Text style={styles.compatibleDeviceName}>MyRep Tracker</Text>
                  </View>
                  <View style={styles.compatibleDevice}>
                    <View style={styles.compatibleDeviceIcon}>
                      <Bluetooth size={16} color="#648564" />
                    </View>
                    <Text style={styles.compatibleDeviceName}>MyRep Pro</Text>
                  </View>
                  <View style={styles.compatibleDevice}>
                    <View style={styles.compatibleDeviceIcon}>
                      <Bluetooth size={16} color="#648564" />
                    </View>
                    <Text style={styles.compatibleDeviceName}>MyRep Coach</Text>
                  </View>
                </View>
              </View>
            </Animated.View>
          </>
        )}
        
        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 15,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    fontFamily: 'Inter-Bold',
  },
  refreshButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bluetoothCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  bluetoothHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bluetoothIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#648564',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  bluetoothInfo: {
    flex: 1,
  },
  bluetoothTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
    fontFamily: 'Inter-SemiBold',
  },
  bluetoothStatus: {
    fontSize: 14,
    color: '#8E8E93',
    fontFamily: 'Inter-Regular',
  },
  bluetoothWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 149, 0, 0.1)',
    borderRadius: 8,
    padding: 10,
    marginTop: 15,
  },
  warningText: {
    flex: 1,
    fontSize: 14,
    color: '#FF9500',
    marginLeft: 10,
    fontFamily: 'Inter-Regular',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 10,
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    fontFamily: 'Inter-SemiBold',
  },
  scanButton: {
    backgroundColor: '#648564',
    borderRadius: 10,
    marginHorizontal: 20,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  scanButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  scanningContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 20,
  },
  scanningText: {
    fontSize: 16,
    color: '#8E8E93',
    fontFamily: 'Inter-Regular',
  },
  deviceCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 10,
    padding: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  deviceInfo: {
    flex: 1,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
    fontFamily: 'Inter-SemiBold',
  },
  deviceId: {
    fontSize: 12,
    color: '#8E8E93',
    fontFamily: 'Inter-Regular',
  },
  signalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  signalText: {
    fontSize: 14,
    marginRight: 10,
    fontFamily: 'Inter-Medium',
  },
  rescanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginTop: 5,
    marginBottom: 20,
    padding: 10,
  },
  rescanButtonText: {
    fontSize: 14,
    color: '#648564',
    marginLeft: 5,
    fontFamily: 'Inter-Medium',
  },
  helpCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  helpItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
  },
  helpText: {
    fontSize: 16,
    color: '#333',
    fontFamily: 'Inter-Regular',
  },
  helpDivider: {
    height: 1,
    backgroundColor: '#f0f0f0',
    marginHorizontal: 15,
  },
  connectedDeviceCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  connectedDeviceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  connectedDeviceIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  connectedDeviceInfo: {
    flex: 1,
  },
  connectedDeviceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
    fontFamily: 'Inter-SemiBold',
  },
  connectedDeviceStatus: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
  },
  disconnectButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
  },
  disconnectText: {
    fontSize: 14,
    color: '#FF3B30',
    fontFamily: 'Inter-Medium',
  },
  deviceStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 15,
    marginBottom: 15,
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginBottom: 5,
    fontFamily: 'Inter-Regular',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    fontFamily: 'Inter-SemiBold',
  },
  deviceActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  deviceActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(100, 133, 100, 0.1)',
    borderRadius: 8,
    paddingVertical: 10,
    marginHorizontal: 5,
  },
  deviceActionText: {
    fontSize: 14,
    color: '#648564',
    marginLeft: 5,
    fontFamily: 'Inter-Medium',
  },
  statusCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  statusIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 15,
  },
  statusText: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    fontFamily: 'Inter-Regular',
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'Inter-Medium',
  },
  deviceInfoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  deviceInfoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  deviceInfoLabel: {
    fontSize: 14,
    color: '#8E8E93',
    fontFamily: 'Inter-Regular',
  },
  deviceInfoValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
    fontFamily: 'Inter-Medium',
  },
  deviceCompatibilityCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  deviceCompatibilityTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
    fontFamily: 'Inter-SemiBold',
  },
  deviceCompatibilityText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
    fontFamily: 'Inter-Regular',
  },
  compatibleDevicesList: {
    marginTop: 5,
  },
  compatibleDevice: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  compatibleDeviceIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(100, 133, 100, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  compatibleDeviceName: {
    fontSize: 14,
    color: '#333',
    fontFamily: 'Inter-Regular',
  },
  bottomPadding: {
    height: 80,
  },
});