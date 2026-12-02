export function sameIdentity(left, right) {
    if (left === null || right === null) {
        return left === right;
    }
    return left.packageId === right.packageId
        && left.revision === right.revision
        && left.integrityDigest === right.integrityDigest;
}

export function createMemoryTarget() {
    let saved = null;
    return Object.freeze({
        read() {
            return saved?.archive ?? null;
        },
        readIdentity() {
            return saved?.identity ?? null;
        },
        commit(expected, candidate) {
            if (!sameIdentity(saved?.identity ?? null, expected)) {
                return "conflict";
            }
            saved = candidate;
            return "saved";
        },
    });
}
