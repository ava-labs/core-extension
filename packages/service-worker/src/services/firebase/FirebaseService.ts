import { isSupportedBrowser, Monitoring } from '@core/common';
import {
  FcmMessageListener,
  FeatureFlagEvents,
  FeatureGates,
  FirebaseEvents,
} from '@core/types';
import { EventEmitter } from 'events';
import { FirebaseApp, initializeApp } from 'firebase/app';
import { deleteToken, getToken } from 'firebase/messaging';
import {
  getMessaging,
  isSupported as isSupportedBrowserByFcm,
  MessagePayload,
  onBackgroundMessage,
} from 'firebase/messaging/sw';
import { singleton } from 'tsyringe';
import { FeatureFlagService } from '../featureFlags/FeatureFlagService';

@singleton()
export class FirebaseService {
  #app?: FirebaseApp;
  #isFcmInitialized = false;
  #fcmToken?: string;
  #firebaseEventEmitter = new EventEmitter();
  #fcmMessageEventEmitter = new EventEmitter();
  #fcmMessageHandlers: Record<string, (payload: MessagePayload) => void> = {};

  constructor(private featureFlagService: FeatureFlagService) {
    if (!process.env.FIREBASE_CONFIG) {
      throw new Error('FIREBASE_CONFIG is missing');
    }

    this.#app = initializeApp(
      JSON.parse(Buffer.from(process.env.FIREBASE_CONFIG, 'base64').toString()),
    );

    if (!isSupportedBrowser()) {
      return;
    }

    // Initialize background message listener only if FCM is supported
    // This prevents IndexedDB errors in Safari iFrames, Firefox Private Browsing, etc.
    isSupportedBrowserByFcm()
      .then((isSupported) => {
        if (isSupported && this.#app) {
          onBackgroundMessage(getMessaging(this.#app), (payload) => {
            this.#handleMessage(payload);
          });
        }
      })
      .catch((err) => {
        Monitoring.sentryCaptureException(
          err instanceof Error ? err : new Error(String(err)),
          Monitoring.SentryExceptionTypes.FIREBASE,
        );
      });

    this.featureFlagService.addListener(
      FeatureFlagEvents.FEATURE_FLAG_UPDATED,
      async (featureFlags) => {
        const isSupported = await isSupportedBrowserByFcm();

        if (!isSupported) {
          return;
        }

        try {
          if (
            this.#isFcmInitialized &&
            !featureFlags[FeatureGates.FIREBASE_CLOUD_MESSAGING]
          ) {
            await deleteToken(getMessaging(this.#app));

            this.#isFcmInitialized = false;
            this.#fcmToken = undefined;
            this.#firebaseEventEmitter.emit(FirebaseEvents.FCM_TERMINATED);
            return;
          }

          if (
            !this.#isFcmInitialized &&
            featureFlags[FeatureGates.FIREBASE_CLOUD_MESSAGING]
          ) {
            this.#fcmToken = await getToken(getMessaging(this.#app), {
              serviceWorkerRegistration: globalThis.registration,
            });

            this.#isFcmInitialized = true;
            this.#firebaseEventEmitter.emit(FirebaseEvents.FCM_INITIALIZED);
            return;
          }
        } catch (err) {
          Monitoring.sentryCaptureException(
            err as Error,
            Monitoring.SentryExceptionTypes.FIREBASE,
          );
        }
      },
    );
  }

  get isFcmInitialized() {
    return this.#isFcmInitialized;
  }

  getFirebaseApp() {
    return this.#app;
  }

  getFcmToken() {
    return this.#fcmToken;
  }

  addFirebaseEventListener<T = unknown>(
    event: FirebaseEvents,
    callback: () => T,
  ) {
    this.#firebaseEventEmitter.on(event, callback);
  }

  addFcmMessageListener(type: string, listener: FcmMessageListener) {
    if (this.#fcmMessageHandlers[type]) {
      throw new Error(`Message handler for type ${type} already exists`);
    }

    this.#fcmMessageEventEmitter.on(type, listener);
    this.#fcmMessageHandlers[type] = listener;
  }

  async #handleMessage(payload: MessagePayload) {
    const type = payload.data?.type ?? '';

    if (this.#fcmMessageHandlers[type]) {
      this.#fcmMessageEventEmitter.emit(type, payload);
    }
  }
}
