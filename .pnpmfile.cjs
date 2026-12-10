// The server uses @better-auth/expo without the optional Expo peers of its client entry.
function readPackage(pkg) {
  if (pkg.name === "@better-auth/expo") {
    for (const name of Object.keys(pkg.peerDependencies ?? {})) {
      if (name.startsWith("expo-")) {
        delete pkg.peerDependencies[name];
        delete pkg.peerDependenciesMeta?.[name];
      }
    }
  }
  return pkg;
}

module.exports = { hooks: { readPackage } };
