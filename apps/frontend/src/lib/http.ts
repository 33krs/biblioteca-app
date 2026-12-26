// fetch rejects with a TypeError, in the browser's language, when the server
// cannot be reached. Cancelled requests keep their AbortError.
export async function request(input: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.');
    }
    throw error;
  }
}
