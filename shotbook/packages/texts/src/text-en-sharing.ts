/** The English texts on sharing photos, apart from the others so that the first screen need not load them: `addEnglish` adds them. */
export const enSharing = {
  'share.offer': 'Share this photo to improve the hole search',
  'share.offer.next':
    'The shots are added first. You then see the photo and what is sent, and choose to send it or not.',
  'share.only': 'Only a photo you choose to share leaves this device.',
  'share.title': 'Share this photo?',
  'share.preview': 'The photo as it is sent, with its marks',
  'share.what':
    '**Sent:** this photo without location or camera data, the hole marks, what the search found, the target face, the hole size, how many marks you corrected, your answers below with your name if you enter one, and the app’s version and language. We add the time we received it. Nothing else from your sessions.',
  'share.use':
    '**Use:** the photo is stored in the EU to improve the hole search. Unless you allow the public photo page below, it is not published and only the Shotbook team looks at it.',
  'share.terms':
    'By sending it, you allow {owner} to train and test the hole models of RangeFoundry with the photo and its marks, and to publish those models.',
  'share.check':
    '**Limits against abuse:** when you send or delete a photo, the app loads a bot check from another company. It and our hosting provider see your network address. We store only a hash of your network, which changes every day, to count photos. It is deleted after about two days.',
  'share.canDelete':
    '**Delete:** at any time under Settings > Shared photos. Only this device can delete it: if you clear the browser’s data, the list is lost. A model that is already trained keeps what it learned. A public photo leaves the photo page with its next update. Copies others made cannot be called back. After a delete, only the photo’s id, a hash of the delete secret and a note of the delete stay on the server.',
  'share.noNames': 'No faces, names or number plates are visible.',
  'share.ownPhoto': 'I took this photo and own the rights to it.',
  'share.publicOk': 'Also show this photo on the public Shotbook photo page. (optional)',
  'share.publicOk.name': 'Your name is shown with the photo.',
  'share.name': 'Submitted by (optional)',
  'share.name.hint': 'A name or nickname, stored with the photo. You can leave it empty.',
  'share.submittedBy': 'Submitted by: {name}',
  'share.noName': 'Submitted without a name',
  'share.public': 'Allowed on the public photo page',
  'share.notPublic': 'Not public',
  'share.change': 'To change the name or whether a photo is public, delete it and share it again.',
  'share.allMarked': 'Every bullet hole on the photo has a mark. (optional)',
  'share.send': 'Send',
  'share.dontSend': 'Don’t send',
  'share.sending': 'Sending…',
  'share.sent': 'Sent. Thank you.',
  'share.kept': 'The photo is not sent yet. It waits under Settings > Shared photos, where you can send or remove it.',
  'share.problem.offline': 'The sharing service did not answer.',
  'share.problem.full': 'Sharing is full at the moment. Try again later.',
  'share.problem.dailyLimit': 'Your network has reached its limit for today. Try again tomorrow.',
  'share.problem.tooMany': 'Too many at once. Try again in a minute.',
  'share.problem.failed': 'The sharing service did not accept it. Try again later.',
  'share.problem.rightsTo':
    'The sharing service does not accept the name you gave the rights to. To share this photo, remove it under Settings > Shared photos and share it again.',
  'share.notStored': 'This browser could not keep what is needed to delete the photo later, so nothing was sent.',
  'share.cannot': 'This photo cannot be shared. Nothing was sent.',
  'share.responsible':
    '{owner} is responsible for the photos you share and answers questions about privacy and deletion.',
  'share.unknown':
    'We do not know whether the photo arrived. Send it again or remove it under Settings > Shared photos.',
  'share.state.unknown': 'We do not know whether the photo arrived. Send it again or remove it.',
  'share.state.unknown.off': 'We do not know whether the photo arrived. You can remove it.',
  'share.off':
    'Sharing is off at the moment. Photos not sent yet stay on this device. You can still delete photos you shared.',
  'share.state.lost':
    'Not deleted: the server does not know this photo, so the app no longer asks by itself. Write to {owner} with its id to have it deleted.',
  'share.noDelete': 'Deleting is not possible in this version of the app.',
  'share.noDelete.write': 'To have a photo deleted, write to {owner} with its id.',
  'share.problem.gone': 'The photo was removed in the meantime, so it is not shared.',
  'share.keepId':
    'Keep the id of this photo: with it you can write to {owner} even when this device has lost the list.',
  'share.copyId': 'Copy id',
  'share.copied': 'Copied',
  'share.list': 'Shared photos',
  'share.none': 'No photo was shared from this device.',
  'share.state.waiting': 'Not sent yet',
  'share.state.deleting': 'Not deleted yet. The app asks again when you next open it with a connection.',
  'share.again': 'Try again',
  'share.remove': 'Remove',
  'share.id': 'Id: {id}',
  'share.delete.title': 'Delete this shared photo?',
  'share.delete.text':
    'It is removed from the server at once, and from our training photos within 30 days. A model that is already trained keeps what it learned. A public photo leaves the photo page with its next update. Copies others made cannot be called back. After a delete, only the photo’s id, a hash of the delete secret and a note of the delete stay on the server.',
  'share.privacy':
    '**Sharing is your choice, photo by photo.** We get the photo without location or camera data, its hole marks, what the search found, the target face, the hole size, how many marks you corrected, your answers with your name if you entered one, the app’s version and language, and the time we received it. We use them to improve the hole search. They are stored in the EU. Only if you allowed it, the public Shotbook photo page shows the photo, with your name if you entered one.',
  'share.privacy.kept':
    '**We keep a photo** until you delete it here or we no longer need it. Only this device can delete it: if you clear the browser’s data, this list is lost. Note the id of a photo to be able to write to us about it even then. A public photo leaves the photo page with its next update. Copies others made cannot be called back. After a delete, only the photo’s id, a hash of the delete secret and a note of the delete stay on the server. You can also complain to a data protection authority.',
} as const
