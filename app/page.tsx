import { Bar } from "@/components/Bar";
import { BigPicture } from "@/components/BigPicture";
import { Panel } from "@/components/Panel";
import { Pick } from "@/components/Pick";
import { Shot } from "@/components/Shot";
import { Stop } from "@/components/Stop";
import { Walk } from "@/components/Walk";
import {
  about,
  awards,
  companions,
  contact,
  education,
  experience,
  labels,
  me,
  projectNumber,
  projects,
  stage,
  type Link,
  type Role,
} from "@/lib/content";
import { nice } from "@/lib/typography";
import { placeScript } from "@/lib/walk/place";

const NewTab = { target: "_blank", rel: "noopener" };

const Lines = ({ lines }: { lines: (Link | string)[] }) =>
  lines.map((line) =>
    typeof line === "string" ? (
      <p key={line}>{nice(line)}</p>
    ) : (
      <p key={line.label}>
        <a href={line.href} {...NewTab}>
          {nice(line.label)}
        </a>
      </p>
    ),
  );

const Roles = ({ roles }: { roles: Role[] }) =>
  roles.map(({ role, where, when, what }) => (
    <p key={role}>
      <b>{role}</b>, {where}. {when}.{what && ` ${nice(what)}`}
    </p>
  ));

/** What Jordan says at this place. With the town it's in a speech bubble next to him. */
const Said = ({ children }: { children: string }) => <blockquote className="said">{nice(children)}</blockquote>;

export default function Home() {
  return (
    <>
      <a className="skip" href="#text">
        {labels.skip}
      </a>
      <Bar />
      <Panel />
      <main id="text" tabIndex={-1}>
        <Stop
          id="start"
          photo={<img className="photo" {...me.photo} fetchPriority="high" />}
          controls={
            <>
              <button className="face" type="button" aria-pressed="false" aria-label={labels.photo} />
              <Pick />
            </>
          }
        >
          <h1>
            Junior <br />
            Project <br />
            Manager
          </h1>
          <p>
            <b>{me.name}</b>, {me.study}
          </p>
          <p className="tight">{me.start}</p>
          <div className="row">
            <a className="button full" href={me.cv} {...NewTab}>
              {labels.viewCv}
            </a>
            <a className="button line on-paper" href={`mailto:${me.email}`}>
              {labels.email}
            </a>
          </div>
        </Stop>

        <Stop id="about">
          <h2>{about.title}</h2>
          <Lines lines={about.lines} />
          <p id="walking-with">
            {about.walking} <b>{companions.panda.name}</b>
            {`, ${companions.panda.who}.`}
          </p>
        </Stop>

        <Stop id="education">
          <h2>{education.title}</h2>
          <p>
            <b>{education.school}</b>
            <br />
            {education.degree}
          </p>
          <Lines lines={education.lines} />
        </Stop>

        {projects.map(({ id, name, lines, said, app }, index) => (
          <article key={id} aria-label={name}>
            <Stop id={id}>
              <p className="sign">{projectNumber(index)}</p>
              <h2>{name}</h2>
              <Lines lines={lines} />
              <Said>{said}</Said>
            </Stop>
            <Stop id={`${id}-app`}>
              <Lines lines={app.lines} />
              {app.link && (
                <div className="row">
                  <a className="button line on-paper" href={app.link.href} {...NewTab}>
                    {app.link.label}
                  </a>
                </div>
              )}
              <Shot picture={app.picture} full={app.full} />
            </Stop>
          </article>
        ))}

        <Stop id="experience" evening>
          <h2>{experience.title}</h2>
          <Roles roles={experience.roles.slice(0, 2)} />
        </Stop>
        <Stop id="experience-more" evening>
          <Roles roles={experience.roles.slice(2)} />
        </Stop>

        <Stop id="stage" evening>
          <h2>{stage.title}</h2>
          <Lines lines={stage.lines} />
          <Said>{stage.said}</Said>
          <Shot picture={stage.picture} />
        </Stop>

        <Stop id="awards" evening>
          <h2>{awards.title}</h2>
          <ul className="awards">
            {awards.list.map(({ place, what, href }) => (
              <li key={what}>
                <a href={href} {...NewTab}>
                  <b>{place}</b>, {what}
                </a>
              </li>
            ))}
          </ul>
          <p>
            {labels.certificates}:{" "}
            {awards.certificates.map((item, index) => (
              <span key={index}>
                {index > 0 && ", "}
                {typeof item === "string" ? (
                  nice(item)
                ) : (
                  <a href={item.href} {...NewTab}>
                    {item.label}
                  </a>
                )}
              </span>
            ))}
            .
          </p>
        </Stop>

        <Stop id="contact" evening>
          <h2>{nice(contact.title)}</h2>
          <p>{nice(contact.line)}</p>
          <div className="row">
            <a className="button full" href={`mailto:${me.email}`}>
              {labels.email}
            </a>
            <a className="button line on-paper" href={me.linkedin} {...NewTab}>
              {labels.linkedin}
            </a>
            <a className="button line on-paper" href={me.cv} {...NewTab}>
              {labels.viewCv}
            </a>
          </div>
          <p className="last">
            <a href={`mailto:${me.email}`}>{me.email}</a>
            <a href="#start">{labels.back}</a>
          </p>
          <p className="place">{contact.place}</p>
        </Stop>
      </main>
      <BigPicture />
      <script dangerouslySetInnerHTML={{ __html: placeScript }} />
      <Walk />
    </>
  );
}
