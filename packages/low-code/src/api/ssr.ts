import base from './base';

export function fetchSSRComponent(component: string, props?: any) {
  return base.post('fetchSSRComponent', { component, props });
}
