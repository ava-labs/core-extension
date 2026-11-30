import {
  createTransferManager,
  type TransferManager,
} from '@avalabs/fusion-sdk';
import { useEffect, useRef, useState } from 'react';

import { useFeatureFlagContext } from '@core/ui';
import { hasAtLeastOneElement, getEnabledTransferServices } from '@core/common';

import { useSigners } from './useSigners';
import { useTransferEnvironment } from './useTransferEnvironment';
import { useTransferServiceInitializers } from './useTransferServiceInitializers';

type ManagerState = {
  key: string;
  manager?: TransferManager;
  error: boolean;
};

export const useTransferManager = ({ enabled = true } = {}) => {
  const { featureFlags } = useFeatureFlagContext();
  const [state, setState] = useState<ManagerState>();

  const signers = useSigners();
  const environment = useTransferEnvironment();
  const enabledServices = getEnabledTransferServices(featureFlags);
  const { serviceInitializers, capabilitySignature } =
    useTransferServiceInitializers(enabledServices, signers);

  const serviceInitializersRef = useRef(serviceInitializers);
  serviceInitializersRef.current = serviceInitializers;

  const hasInitializers = hasAtLeastOneElement(serviceInitializers);
  const key =
    enabled && environment && hasInitializers
      ? `${environment}:${enabledServices.join(',')}:${capabilitySignature}`
      : undefined;

  useEffect(() => {
    const initializers = serviceInitializersRef.current;

    if (!key || !environment || !hasAtLeastOneElement(initializers)) {
      setState(undefined);
      return;
    }

    // We need to use a flag to abort setting of the manager if the component is unmounted.
    // Otherwise we run into race-conditions (i.e. if two managers are created in quick succession).
    let aborted = false;

    createTransferManager({
      environment,
      serviceInitializers: initializers,
    })
      .then((_manager) => {
        if (aborted) return;

        setState({ key, manager: _manager, error: false });
      })
      .catch((err) => {
        if (aborted) return;

        setState({
          key,
          manager: undefined,
          error: true,
        });
        console.error('[useTransferManager]', err);
      });

    return () => {
      aborted = true;
    };
  }, [key, environment]);

  const current = key !== undefined && state?.key === key ? state : undefined;

  return {
    manager: current?.manager,
    error: current?.error ?? false,
  };
};
