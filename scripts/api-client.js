(function initializeApiClient(global) {
  function createApiClient({ getHeaders, fetchImpl = global.fetch } = {}) {
    if (typeof getHeaders !== 'function') {
      throw new TypeError('An API header provider is required.');
    }
    if (typeof fetchImpl !== 'function') {
      throw new TypeError('A fetch implementation is required.');
    }

    function request(url, options = {}) {
      const headers = { ...getHeaders(), ...(options.headers || {}) };
      return fetchImpl(url, { ...options, headers });
    }

    function get(url, options = {}) {
      return request(url, options);
    }

    function post(url, body, options = {}) {
      return request(url, {
        ...options,
        method: 'POST',
        body: JSON.stringify(body),
      });
    }

    function remove(url, options = {}) {
      return request(url, { ...options, method: 'DELETE' });
    }

    function patch(url, operations, options = {}) {
      return request(url, {
        ...options,
        method: 'PATCH',
        headers: {
          ...(options.headers || {}),
          'Content-Type': 'application/json-patch+json',
        },
        body: JSON.stringify(operations),
      });
    }

    function createWorkItem(url, operations, options = {}) {
      return request(url, {
        ...options,
        method: 'POST',
        headers: {
          ...(options.headers || {}),
          'Content-Type': 'application/json-patch+json',
        },
        body: JSON.stringify(operations),
      });
    }

    return Object.freeze({ request, get, post, remove, patch, createWorkItem });
  }

  global.DevOpsApiClient = Object.freeze({ createApiClient });
})(window);