import axios from 'axios';

const mockApi = axios.create({
  baseURL: 'https://jsonplaceholder.typicode.com',
  timeout: 10000,
});

export async function fetchSampleTasks(signal) {
  const { data } = await mockApi.get('/users/1/todos', { signal });
  if (!Array.isArray(data)) {
    throw new Error('Expected a list of sample tasks.');
  }

  return data.slice(0, 8);
}
