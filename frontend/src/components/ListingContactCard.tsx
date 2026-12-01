import type { ContactDetails } from '../requests/useListingContact';

interface ListingContactCardProps {
  contact: ContactDetails;
  heading: string;
  description: string;
}

export function ListingContactCard({
  contact,
  heading,
  description,
}: ListingContactCardProps) {
  return (
    <section className="listing-contact-card" aria-labelledby="contact-title">
      <span className="eyebrow">Contact shared</span>
      <h2 id="contact-title">{heading}</h2>
      <p>{description}</p>
      <p className="listing-contact-details">
        <strong>{contact.name}</strong>
        <a className="text-link" href={`mailto:${contact.email}`}>
          {contact.email}
        </a>
      </p>
    </section>
  );
}
