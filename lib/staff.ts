/**
 * Staff shown on the /team page. Edit this list to add, change or remove people.
 * It does not depend on the database, so these profiles always appear.
 *
 * Photos: upload the image to the repository folder `public/staff/` (create the
 * folder by uploading a file with that path), then use '/staff/<file name>' below.
 * A full https:// image address also works. Leave `photo` out to show initials.
 *
 * Contact details are shown only if you fill them in, so leave out anything
 * the person does not want published.
 *
 * The three entries below are SAMPLES so you can see the layout. Replace them
 * with real people and delete the `placeholder: true` line from each.
 */
export type StaffProfile = {
  name: string;
  title: string;
  bio: string;
  photo?: string;
  email?: string;
  phone?: string;
  /** Full https:// address of the person's LinkedIn page. */
  linkedin?: string;
  /** Marks a sample profile. Remove it once the entry is a real person. */
  placeholder?: boolean;
};

export const staff: StaffProfile[] = [
  {
    name: 'Team member name',
    title: 'Head of Property Advisory',
    bio: 'Add a short biography here: background, areas of focus and how this person helps clients buy, sell or rent.',
    placeholder: true,
  },
  {
    name: 'Team member name',
    title: 'Client Operations Manager',
    bio: 'Add a short biography here: background, areas of focus and how this person supports clients through enquiries and documentation.',
    placeholder: true,
  },
  {
    name: 'Team member name',
    title: 'Investment Partnerships Lead',
    bio: 'Add a short biography here: background, areas of focus and how this person supports real estate and agricultural investment enquiries.',
    placeholder: true,
  },
];
