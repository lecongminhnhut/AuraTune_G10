// Local only: dependencies are unavailable here; the tested adapters receive explicit fixtures.
import { registerHooks } from 'node:module';
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '../config/cloudinary.js') return { url: 'data:text/javascript,export%20function%20getCloudinary()%7Bthrow%20Error(%22Cloudinary%20must%20be%20injected%22)%7D', shortCircuit: true };
    if (specifier === 'file-type') return { url: 'data:text/javascript,export%20async%20function%20fileTypeFromBuffer()%7Bthrow%20Error(%22Audio%20validator%20must%20be%20injected%22)%7D', shortCircuit: true };
    return nextResolve(specifier, context);
  }
});
