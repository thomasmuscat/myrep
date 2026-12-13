import AsyncStorage from '@react-native-async-storage/async-storage';

// Types pour les appareils Bluetooth
export interface BluetoothDevice {
  id: string;
  name: string;
  rssi: number;
  type: 'MyRep' | 'Unknown';
  firmwareVersion?: string;
  batteryLevel?: number;
  lastConnected?: string;
  macAddress?: string;
}

// État de la connexion
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

// Classe pour gérer les connexions Bluetooth
class BluetoothManager {
  private static instance: BluetoothManager;
  private isBluetoothEnabled: boolean = false;
  private isScanning: boolean = false;
  private connectedDevice: BluetoothDevice | null = null;
  private connectionStatus: ConnectionStatus = 'disconnected';
  private listeners: Array<(status: ConnectionStatus, device?: BluetoothDevice | null) => void> = [];
  
  // Constructeur privé pour le singleton
  private constructor() {
    // Initialiser l'état Bluetooth
    this.checkBluetoothStatus();
    this.loadConnectedDevice();
  }
  
  // Obtenir l'instance unique
  public static getInstance(): BluetoothManager {
    if (!BluetoothManager.instance) {
      BluetoothManager.instance = new BluetoothManager();
    }
    return BluetoothManager.instance;
  }
  
  // Vérifier si le Bluetooth est activé
  private async checkBluetoothStatus(): Promise<boolean> {
    try {
      const storedState = await AsyncStorage.getItem('bluetooth_enabled');
      this.isBluetoothEnabled = storedState === 'true';
      return this.isBluetoothEnabled;
    } catch (error) {
      console.error('Erreur lors de la vérification de l\'état Bluetooth:', error);
      this.isBluetoothEnabled = false;
      return false;
    }
  }
  
  // Activer ou désactiver le Bluetooth
  public async toggleBluetooth(enable: boolean): Promise<boolean> {
    try {
      this.isBluetoothEnabled = enable;
      await AsyncStorage.setItem('bluetooth_enabled', enable.toString());
      
      // Si on désactive le Bluetooth, déconnecter l'appareil
      if (!enable && this.connectedDevice) {
        await this.disconnect();
      }
      
      return this.isBluetoothEnabled;
    } catch (error) {
      console.error('Erreur lors de la modification de l\'état Bluetooth:', error);
      return this.isBluetoothEnabled;
    }
  }
  
  // Vérifier si le Bluetooth est activé
  public isEnabled(): boolean {
    return this.isBluetoothEnabled;
  }
  
  // Charger l'appareil connecté depuis le stockage
  private async loadConnectedDevice(): Promise<void> {
    try {
      const deviceJson = await AsyncStorage.getItem('connected_device');
      if (deviceJson) {
        this.connectedDevice = JSON.parse(deviceJson);
        this.connectionStatus = 'connected';
        this.notifyListeners();
      }
    } catch (error) {
      console.error('Erreur lors du chargement de l\'appareil connecté:', error);
    }
  }
  
  // Sauvegarder l'appareil connecté dans le stockage
  private async saveConnectedDevice(): Promise<void> {
    try {
      if (this.connectedDevice) {
        await AsyncStorage.setItem('connected_device', JSON.stringify(this.connectedDevice));
      } else {
        await AsyncStorage.removeItem('connected_device');
      }
    } catch (error) {
      console.error('Erreur lors de la sauvegarde de l\'appareil connecté:', error);
    }
  }
  
  // Générer une adresse MAC aléatoire
  private generateRandomMacAddress(): string {
    const hexDigits = '0123456789ABCDEF';
    let macAddress = '';
    
    for (let i = 0; i < 6; i++) {
      let part = '';
      for (let j = 0; j < 2; j++) {
        part += hexDigits.charAt(Math.floor(Math.random() * 16));
      }
      macAddress += part;
      if (i < 5) macAddress += ':';
    }
    
    return macAddress;
  }
  
  // Rechercher des appareils Bluetooth
  public async scanForDevices(): Promise<BluetoothDevice[]> {
    if (!this.isBluetoothEnabled) {
      throw new Error('Bluetooth is not enabled');
    }
    
    if (this.isScanning) {
      throw new Error('Already scanning');
    }
    
    this.isScanning = true;
    
    // Simuler la recherche d'appareils
    return new Promise((resolve) => {
      setTimeout(() => {
        this.isScanning = false;
        
        // Générer des appareils aléatoires
        const devices: BluetoothDevice[] = [
          {
            id: 'MR-' + Math.floor(Math.random() * 10000).toString().padStart(4, '0'),
            name: 'MyRep Tracker',
            rssi: -Math.floor(Math.random() * 30 + 50), // -50 à -80
            type: 'MyRep',
            firmwareVersion: '2.1.0',
            batteryLevel: Math.floor(Math.random() * 30 + 70), // 70% à 100%
            macAddress: this.generateRandomMacAddress()
          },
          {
            id: 'MR-' + Math.floor(Math.random() * 10000).toString().padStart(4, '0'),
            name: 'MyRep Pro',
            rssi: -Math.floor(Math.random() * 30 + 60), // -60 à -90
            type: 'MyRep',
            firmwareVersion: '3.0.2',
            batteryLevel: Math.floor(Math.random() * 50 + 50), // 50% à 100%
            macAddress: this.generateRandomMacAddress()
          }
        ];
        
        resolve(devices);
      }, 2000); // Simuler un délai de recherche de 2 secondes
    });
  }
  
  // Se connecter à un appareil
  public async connect(device: BluetoothDevice): Promise<boolean> {
    if (!this.isBluetoothEnabled) {
      throw new Error('Bluetooth is not enabled');
    }
    
    this.connectionStatus = 'connecting';
    this.notifyListeners();
    
    // Simuler le processus de connexion
    return new Promise((resolve) => {
      setTimeout(() => {
        // 90% de chance de réussite
        const success = Math.random() < 0.9;
        
        if (success) {
          this.connectedDevice = {
            ...device,
            lastConnected: new Date().toISOString()
          };
          this.connectionStatus = 'connected';
          this.saveConnectedDevice();
          this.notifyListeners();
          resolve(true);
        } else {
          this.connectionStatus = 'error';
          this.notifyListeners();
          setTimeout(() => {
            this.connectionStatus = 'disconnected';
            this.notifyListeners();
          }, 3000);
          resolve(false);
        }
      }, 2000); // Simuler un délai de connexion de 2 secondes
    });
  }
  
  // Se déconnecter de l'appareil
  public async disconnect(): Promise<boolean> {
    if (!this.connectedDevice) {
      return true;
    }
    
    // Simuler le processus de déconnexion
    return new Promise((resolve) => {
      setTimeout(() => {
        this.connectedDevice = null;
        this.connectionStatus = 'disconnected';
        this.saveConnectedDevice();
        this.notifyListeners();
        resolve(true);
      }, 1000); // Simuler un délai de déconnexion de 1 seconde
    });
  }
  
  // Obtenir l'appareil actuellement connecté
  public getConnectedDevice(): BluetoothDevice | null {
    return this.connectedDevice;
  }
  
  // Obtenir l'état de la connexion
  public getConnectionStatus(): ConnectionStatus {
    return this.connectionStatus;
  }
  
  // Ajouter un écouteur pour les changements d'état
  public addConnectionListener(listener: (status: ConnectionStatus, device?: BluetoothDevice | null) => void): void {
    this.listeners.push(listener);
  }
  
  // Supprimer un écouteur
  public removeConnectionListener(listener: (status: ConnectionStatus, device?: BluetoothDevice | null) => void): void {
    this.listeners = this.listeners.filter(l => l !== listener);
  }
  
  // Notifier tous les écouteurs
  private notifyListeners(): void {
    this.listeners.forEach(listener => {
      listener(this.connectionStatus, this.connectedDevice);
    });
  }
  
  // Mettre à jour le firmware de l'appareil
  public async updateFirmware(): Promise<boolean> {
    if (!this.connectedDevice || this.connectionStatus !== 'connected') {
      return false;
    }
    
    // Simuler une mise à jour du firmware
    return new Promise((resolve) => {
      setTimeout(() => {
        if (this.connectedDevice) {
          this.connectedDevice.firmwareVersion = '3.1.0';
          this.saveConnectedDevice();
          this.notifyListeners();
        }
        resolve(true);
      }, 5000); // Simuler un délai de mise à jour de 5 secondes
    });
  }
  
  // Calibrer l'appareil
  public async calibrateDevice(): Promise<boolean> {
    if (!this.connectedDevice || this.connectionStatus !== 'connected') {
      return false;
    }
    
    // Simuler une calibration
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(true);
      }, 3000); // Simuler un délai de calibration de 3 secondes
    });
  }
}

export default BluetoothManager;