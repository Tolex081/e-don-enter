import { calculateLabelRef, calculateValueRefFromAuth, decodePayAddress } from "@anomaorg/anoma-app-sdk";
import { fromHex, toBase64, toHex } from "@anomaorg/anoma-app-sdk/primitives";
import { AuthorityVerifyingKey } from "@anomaorg/arm-bindings";

type Hex = `0x${string}`;

/** The payment program and forwarder that AnomaPay really uses. Live values must come from AnomaPay. */
export type Trusted = { logicRef: Hex; forwarder: Hex };

export type Note = {
  logicRef: string; labelRef: string; valueRef: string; nkCommitment: string; isEphemeral: boolean;
  forwarder: string; token: string;
};

/**
 * Reading a note is not enough to call it money. AnomaPay's own payment program writes the note
 * from the real payment, but a cheat could use another program, or send a real payment that the
 * shop can read and only the cheat can spend. This checks that the note:
 *  - names AnomaPay's payment program and forwarder, and the token it claims;
 *  - is locked to this sale's address, so the owner can spend it.
 *
 * The live source must ALSO check that the note's commitment was created in that transaction.
 * Without that, a different program could write all of these values into a false note.
 */
export function isSpendableByOwner(note: Note, address: string, trusted: Trusted): boolean {
  const owner = decodePayAddress(address);
  const label = calculateLabelRef(trusted.forwarder, note.token as Hex);
  const value = calculateValueRefFromAuth(
    new AuthorityVerifyingKey(owner.authorityPublicKey), toHex(owner.encryptionPublicKey));
  return !note.isEphemeral
    && note.logicRef === toBase64(fromHex(trusted.logicRef))
    && note.forwarder.toLowerCase() === trusted.forwarder.toLowerCase()
    && note.labelRef === toBase64(label.toBytes())
    && note.valueRef === toBase64(value.toBytes())
    && note.nkCommitment === toBase64(owner.nullifierKeyCommitment);
}
