import type { StructureResolver } from 'sanity/structure';
import { SINGLETONS } from './schemaTypes';
import PreordersTool from './tools/preorders/PreordersTool';

const single = (S: Parameters<StructureResolver>[0], id: string, title: string) =>
  S.listItem().title(title).id(id).child(S.document().schemaType(id).documentId(id).title(title));

export const structure: StructureResolver = (S) =>
  S.list()
    .title('NEVMA Style')
    .items([
      S.listItem().title('Pages').child(
        S.list().title('Pages').items(SINGLETONS.filter((s) => s.group === 'pages').map((s) => single(S, s.id, s.title))),
      ),
      S.divider(),
      S.documentTypeListItem('drop').title('Drops'),
      S.listItem()
        .title('Pieces')
        .child(
          S.list()
            .title('Pieces')
            .items([
              S.documentTypeListItem('piece').title('Pieces'),
              S.documentTypeListItem('pieceGroup').title('Product groups'),
            ]),
        ),
      S.documentTypeListItem('category').title('Categories'),
      S.divider(),
      S.listItem().title('Client care and legal').child(
        S.list().title('Client care and legal').items([
          single(S, 'clientCarePage', 'Client care page (FAQ, contact)'),
          S.documentTypeListItem('infoPage').title('Policy and legal pages'),
        ]),
      ),
      S.divider(),
      S.listItem().title('Requests and customers').child(
        S.list().title('Requests and customers').items([
          S.listItem().title('Contact messages').child(S.documentList().title('Contact messages').schemaType('formSubmission').filter('_type == "formSubmission" && form == "contact"').defaultOrdering([{ field: 'createdAt', direction: 'desc' }])),
          S.listItem().title('Contact messages · new').child(S.documentList().title('New').schemaType('formSubmission').filter('_type == "formSubmission" && form == "contact" && status == "new"')),
          S.listItem().title('Notify-me requests').child(S.documentList().title('Notify-me requests').schemaType('formSubmission').filter('_type == "formSubmission" && form == "notify"').defaultOrdering([{ field: 'createdAt', direction: 'desc' }])),
          S.listItem().title('Newsletter sign-ups').child(S.documentList().title('Newsletter').schemaType('formSubmission').filter('_type == "formSubmission" && form == "newsletter"')),
          S.divider(),
          S.listItem().title('Preorders').child(
            S.list()
              .title('Preorders')
              .items([
                S.listItem()
                  .title('All preorders')
                  .child(
                    S.documentList()
                      .title('Preorders')
                      .schemaType('preorder')
                      .filter('_type == "preorder"')
                      .defaultOrdering([{ field: 'createdAt', direction: 'desc' }]),
                  ),
                S.listItem()
                  .title('Waiting')
                  .child(
                    S.documentList()
                      .title('Waiting')
                      .schemaType('preorder')
                      .filter('_type == "preorder" && status == "waiting"')
                      .defaultOrdering([{ field: 'createdAt', direction: 'desc' }]),
                  ),
                S.listItem()
                  .title('Notified')
                  .child(
                    S.documentList()
                      .title('Notified')
                      .schemaType('preorder')
                      .filter('_type == "preorder" && status == "notified"')
                      .defaultOrdering([{ field: 'notifiedAt', direction: 'desc' }]),
                  ),
                S.listItem()
                  .title('Purchased')
                  .child(
                    S.documentList()
                      .title('Purchased')
                      .schemaType('preorder')
                      .filter('_type == "preorder" && status == "purchased"')
                      .defaultOrdering([{ field: 'purchasedAt', direction: 'desc' }]),
                  ),
                S.listItem()
                  .title('Cancelled')
                  .child(
                    S.documentList()
                      .title('Cancelled')
                      .schemaType('preorder')
                      .filter('_type == "preorder" && status == "cancelled"'),
                  ),
                S.listItem()
                  .title('Preorders report')
                  .child(S.component(PreordersTool).title('Preorders report')),
              ]),
          ),
          S.divider(),
          S.documentTypeListItem('customerProfile').title('Customers (wishlist, preferences)'),
          S.documentTypeListItem('alertLog').title('Alerts sent'),
        ]),
      ),
      S.divider(),
      S.listItem().title('Shopify (synced, read-only)').child(
        S.list().title('Shopify (synced by Sanity Connect)').items([
          S.documentTypeListItem('product').title('Products'),
          S.documentTypeListItem('productVariant').title('Variants'),
          S.documentTypeListItem('collection').title('Collections'),
        ]),
      ),
      S.divider(),
      ...SINGLETONS.filter((s) => s.group === 'settings').map((s) => single(S, s.id, s.title)),
    ]);
